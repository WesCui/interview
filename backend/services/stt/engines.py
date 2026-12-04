"""STT engine implementations: Whisper (local), Doubao, and generic HTTP ASR."""

import io
import gzip
import json
import logging
import queue
import struct
import time
import uuid
import wave
import numpy as np
import threading
from typing import Callable, Optional, Any

import requests

from core.logger import get_logger
from .text_utils import TECH_VOCAB, _postprocess, _build_initial_prompt

_log = get_logger("stt.engines")

try:
    import websocket
except ImportError:
    websocket = None


# ---------------------------------------------------------------------------
# Shared audio helpers
# ---------------------------------------------------------------------------

def _audio_to_pcm_int16(audio: np.ndarray) -> np.ndarray:
    if audio.dtype == np.float32 or audio.dtype == np.float64:
        if audio.max() <= 1.0 and audio.min() >= -1.0:
            return (audio * 32767).astype(np.int16)
        return np.clip(audio, -32768, 32767).astype(np.int16)
    if audio.dtype != np.int16:
        return audio.astype(np.int16)
    return audio


def _audio_to_wav_bytes(audio: np.ndarray, sample_rate: int = 16000) -> bytes:
    pcm = _audio_to_pcm_int16(audio)
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(int(sample_rate or 16000))
        wf.writeframes(pcm.tobytes())
    return buf.getvalue()


# ---------------------------------------------------------------------------
# DoubaoSTT – Volcengine streaming ASR
# ---------------------------------------------------------------------------

DOUBAO_ASR_WS_URL = "wss://openspeech.bytedance.com/api/v3/sauc/bigmodel_async"
MSG_FULL_CLIENT_REQUEST = 0x01
MSG_AUDIO_ONLY = 0x02
MSG_FULL_SERVER_RESPONSE = 0x09
MSG_ERROR = 0x0F
FLAG_LAST_AUDIO = 0x02
COMPRESSION_GZIP = 0x01
CHUNK_MS = 200
CHUNK_SAMPLES = 16000 * CHUNK_MS // 1000


def _build_ws_frame_full_request(
    app_key: str,
    boosting_table_id: str,
    language: str = "zh-CN",
    *,
    streaming: bool = False,
    end_window_size: int = 450,
) -> bytes:
    request_cfg: dict[str, Any] = {
        "model_name": "bigmodel",
        "enable_itn": True,
        "enable_punc": True,
    }
    if streaming:
        request_cfg["show_utterances"] = True
        request_cfg["result_type"] = "full"
        request_cfg["end_window_size"] = max(200, min(2000, int(end_window_size)))
    if boosting_table_id and boosting_table_id.strip():
        request_cfg["corpus"] = {"boosting_table_id": boosting_table_id.strip()}

    req: dict[str, Any] = {
        "user": {"uid": app_key},
        "audio": {
            "format": "pcm",
            "rate": 16000,
            "bits": 16,
            "channel": 1,
            "language": language if language and language != "auto" else "zh-CN",
        },
        "request": request_cfg,
    }
    payload_raw = json.dumps(req, ensure_ascii=False).encode("utf-8")
    payload = gzip.compress(payload_raw)
    header = bytes([0x11, 0x10, 0x11, 0x00])
    return header + struct.pack(">I", len(payload)) + payload


def _build_ws_frame_audio(pcm_chunk: bytes, is_last: bool = False) -> bytes:
    payload = gzip.compress(pcm_chunk)
    header = bytes([0x11, 0x22 if is_last else 0x20, 0x01, 0x00])
    return header + struct.pack(">I", len(payload)) + payload


def _extract_ws_error(raw: bytes) -> str:
    code = struct.unpack(">I", raw[4:8])[0] if len(raw) >= 8 else 0
    err_size = struct.unpack(">I", raw[8:12])[0] if len(raw) >= 12 else 0
    err_msg = raw[12:12 + err_size].decode("utf-8", errors="replace") if err_size else ""
    return f"豆包 ASR 错误: {code} {err_msg}".strip()


def _parse_ws_response_detail(data: bytes) -> tuple[int, int, Optional[dict]]:
    if len(data) < 4:
        return 0, 0, None
    msg_type = (data[1] >> 4) & 0x0F
    flags = data[1] & 0x0F
    compression = data[2] & 0x0F
    if msg_type == MSG_ERROR:
        return MSG_ERROR, flags, None
    if msg_type == MSG_FULL_SERVER_RESPONSE:
        if len(data) < 12:
            return msg_type, flags, None
        payload_size = struct.unpack(">I", data[8:12])[0]
        if len(data) < 12 + payload_size:
            return msg_type, flags, None
        raw = data[12 : 12 + payload_size]
        if compression == COMPRESSION_GZIP:
            try:
                raw = gzip.decompress(raw)
            except Exception:
                _log.warning("_parse_ws_response gzip decompress failed")
                return msg_type, flags, None
        try:
            payload = json.loads(raw.decode("utf-8"))
            return msg_type, flags, payload
        except Exception:
            _log.warning("_parse_ws_response invalid JSON at offset %d", len(raw))
            return msg_type, flags, None
    return msg_type, flags, None


def _parse_ws_response(data: bytes) -> tuple[int, Optional[dict]]:
    msg_type, _flags, payload = _parse_ws_response_detail(data)
    return msg_type, payload


class DoubaoSTT:
    """豆包流式语音识别模型，WebSocket 双流式。

    支持两种鉴权方式（自动选择）：
    - 新版控制台：X-Api-Key（api_key 非空时优先使用）
    - 旧版控制台：X-Api-App-Key + X-Api-Access-Key
    """

    def __init__(
        self,
        app_id: str = "",
        access_token: str = "",
        api_key: str = "",
        resource_id: str = "volc.seedasr.sauc.duration",
        boosting_table_id: str = "",
    ):
        self.app_id = app_id or ""
        self.access_token = access_token or ""
        self.api_key = api_key or ""
        self.resource_id = resource_id or "volc.bigasr.sauc.duration"
        self.boosting_table_id = boosting_table_id or ""

    @property
    def model_size(self) -> str:
        return "doubao"

    @property
    def is_loaded(self) -> bool:
        return bool(self.api_key or self.access_token)

    @property
    def is_loading(self) -> bool:
        return False

    def load_model(self) -> None:
        pass

    def change_model(self, _model_size: str) -> None:
        pass

    def _build_headers(self) -> dict:
        if self.api_key:
            return {
                "X-Api-Key": self.api_key,
                "X-Api-Resource-Id": self.resource_id,
                "X-Api-Connect-Id": str(uuid.uuid4()),
            }
        app_key = self.app_id or self.access_token
        return {
            "X-Api-App-Key": app_key,
            "X-Api-Access-Key": self.access_token,
            "X-Api-Resource-Id": self.resource_id,
            "X-Api-Connect-Id": str(uuid.uuid4()),
        }

    def transcribe(self, audio: np.ndarray, sample_rate: int = 16000,
                   position: str = "后端开发", language: str = "Python") -> str:
        if not self.api_key and not self.access_token:
            return ""
        if websocket is None:
            return ""
        app_key = self.app_id or self.access_token or self.api_key
        pcm = _audio_to_pcm_int16(audio)
        if sample_rate != 16000:
            n_orig = len(pcm)
            n_new = int(round(n_orig * 16000 / sample_rate))
            if n_new < 1:
                n_new = 1
            indices = np.linspace(0, n_orig - 1, n_new).astype(np.int32)
            pcm = pcm[indices]

        first_frame = _build_ws_frame_full_request(
            app_key, self.boosting_table_id, language="zh-CN"
        )
        n_samples = len(pcm)
        chunks = []
        offset = 0
        while offset < n_samples:
            take = min(CHUNK_SAMPLES, n_samples - offset)
            chunk_bytes = pcm[offset : offset + take].tobytes()
            is_last = offset + take >= n_samples
            chunks.append(_build_ws_frame_audio(chunk_bytes, is_last=is_last))
            offset += take
        if not chunks:
            pad = np.zeros(CHUNK_SAMPLES, dtype=np.int16)
            chunks = [_build_ws_frame_audio(pad.tobytes(), is_last=True)]

        try:
            ws = websocket.create_connection(
                DOUBAO_ASR_WS_URL,
                header=[f"{k}: {v}" for k, v in self._build_headers().items()],
                timeout=10,
            )
            try:
                ws.send_binary(first_frame)
                time.sleep(0.05)
                for i, frame in enumerate(chunks):
                    ws.send_binary(frame)
                    if i % 10 == 9:
                        time.sleep(0.02)
                final_text = ""
                ws.settimeout(5)
                first_packet = True
                while True:
                    try:
                        raw = ws.recv()
                    except Exception:
                        break
                    if first_packet:
                        ws.settimeout(15)
                        first_packet = False
                    if raw is None:
                        break
                    if isinstance(raw, str):
                        raw = raw.encode("utf-8")
                    msg_type, flags, payload = _parse_ws_response_detail(raw)
                    if msg_type == MSG_ERROR:
                        raise RuntimeError(_extract_ws_error(raw))
                    if msg_type == MSG_FULL_SERVER_RESPONSE and payload:
                        res = payload.get("result") or {}
                        text = (res.get("text") or "").strip()
                        if text:
                            final_text = text
                    if flags in (0x02, 0x03):
                        break
                return _postprocess(final_text) if final_text else ""
            finally:
                ws.close()
        except Exception as e:
            _log.warning("Doubao ASR error: %s", e, exc_info=True)
            if "websocket" in str(type(e).__name__).lower():
                raise RuntimeError(f"豆包 ASR 连接异常: {e}") from e
            raise

    def create_streaming_session(
        self,
        *,
        on_partial: Optional[Callable[[str], None]] = None,
        on_final: Optional[Callable[[str], None]] = None,
        on_error: Optional[Callable[[Exception], None]] = None,
        end_window_size: int = 450,
    ) -> "DoubaoStreamingSession":
        return DoubaoStreamingSession(
            headers_factory=self._build_headers,
            app_key=self.app_id or self.access_token or self.api_key,
            boosting_table_id=self.boosting_table_id,
            on_partial=on_partial,
            on_final=on_final,
            on_error=on_error,
            end_window_size=end_window_size,
        )


def _resample_pcm_16k(pcm: np.ndarray, sample_rate: int) -> np.ndarray:
    if sample_rate == 16000 or len(pcm) == 0:
        return pcm
    n_orig = len(pcm)
    n_new = max(1, int(round(n_orig * 16000 / sample_rate)))
    indices = np.linspace(0, n_orig - 1, n_new).astype(np.int32)
    return pcm[indices]


class DoubaoStreamingSession:
    """Bidirectional WebSocket streaming session for Doubao SAUC v3 ASR.

    Audio chunks are streamed immediately while speaking; interim results trigger
    ``on_partial`` and finalized/definite utterances trigger ``on_final``.
    """

    def __init__(
        self,
        *,
        headers_factory: Callable[[], dict],
        app_key: str,
        boosting_table_id: str = "",
        on_partial: Optional[Callable[[str], None]] = None,
        on_final: Optional[Callable[[str], None]] = None,
        on_error: Optional[Callable[[Exception], None]] = None,
        end_window_size: int = 450,
    ):
        self._headers_factory = headers_factory
        self._app_key = app_key
        self._boosting_table_id = boosting_table_id
        self._on_partial = on_partial
        self._on_final = on_final
        self._on_error = on_error
        self._end_window_size = end_window_size

        self._frame_queue: queue.Queue[Optional[bytes]] = queue.Queue(maxsize=256)
        self._pcm_buf = bytearray()
        self._buf_lock = threading.Lock()
        self._stop_event = threading.Event()
        self._finished_event = threading.Event()
        self._ws: Any = None
        self._ws_lock = threading.Lock()
        self._sender_thread: Optional[threading.Thread] = None
        self._recv_thread: Optional[threading.Thread] = None
        self._emitted_utterances = 0
        self._last_partial = ""
        self._emitted_any_final = False
        self._last_full_text = ""
        self._failed = False
        self._finish_requested = False

    @property
    def is_active(self) -> bool:
        return not self._stop_event.is_set() and not self._failed

    def start(self) -> None:
        if websocket is None:
            raise RuntimeError("websocket-client 未安装，无法使用豆包流式 ASR")
        self._sender_thread = threading.Thread(
            target=self._send_loop,
            daemon=True,
            name="doubao-stt-send",
        )
        self._sender_thread.start()

    def feed_audio(self, audio: np.ndarray, sample_rate: int = 16000) -> None:
        if self._stop_event.is_set() or self._failed:
            return
        pcm = _resample_pcm_16k(_audio_to_pcm_int16(audio), sample_rate)
        raw_bytes = pcm.tobytes()
        if not raw_bytes:
            return
        chunk_bytes_len = CHUNK_SAMPLES * 2
        with self._buf_lock:
            self._pcm_buf.extend(raw_bytes)
            while len(self._pcm_buf) >= chunk_bytes_len:
                slice_bytes = bytes(self._pcm_buf[:chunk_bytes_len])
                del self._pcm_buf[:chunk_bytes_len]
                self._enqueue_frame(_build_ws_frame_audio(slice_bytes, is_last=False))

    def finish(self, timeout: float = 4.0) -> None:
        if self._stop_event.is_set() or self._finish_requested:
            return
        self._finish_requested = True
        with self._buf_lock:
            tail = bytes(self._pcm_buf)
            self._pcm_buf.clear()
        if not tail:
            tail = np.zeros(min(CHUNK_SAMPLES, 1600), dtype=np.int16).tobytes()
        self._enqueue_frame(_build_ws_frame_audio(tail, is_last=True))
        self._enqueue_frame(None)
        if self._sender_thread and self._sender_thread.is_alive():
            self._sender_thread.join(timeout=max(0.5, timeout))
        if self._recv_thread and self._recv_thread.is_alive():
            self._recv_thread.join(timeout=max(0.5, timeout))
        self._close_ws()

    def abort(self) -> None:
        self._stop_event.set()
        self._enqueue_frame(None)
        self._close_ws()

    def _enqueue_frame(self, frame: Optional[bytes]) -> None:
        try:
            self._frame_queue.put_nowait(frame)
        except queue.Full:
            if frame is None:
                try:
                    self._frame_queue.get_nowait()
                    self._frame_queue.put_nowait(None)
                except queue.Empty:
                    pass

    def _close_ws(self) -> None:
        with self._ws_lock:
            ws = self._ws
            self._ws = None
        if ws is not None:
            try:
                ws.close()
            except Exception:
                pass

    def _notify_error(self, exc: Exception) -> None:
        if self._failed:
            return
        self._failed = True
        if self._on_error:
            try:
                self._on_error(exc)
            except Exception:
                pass

    def _send_loop(self) -> None:
        try:
            ws = websocket.create_connection(
                DOUBAO_ASR_WS_URL,
                header=[f"{k}: {v}" for k, v in self._headers_factory().items()],
                timeout=10,
            )
            with self._ws_lock:
                if self._stop_event.is_set():
                    ws.close()
                    return
                self._ws = ws

            first_frame = _build_ws_frame_full_request(
                self._app_key,
                self._boosting_table_id,
                language="zh-CN",
                streaming=True,
                end_window_size=self._end_window_size,
            )
            ws.settimeout(30)
            ws.send_binary(first_frame)
            time.sleep(0.03)

            self._recv_thread = threading.Thread(
                target=self._recv_loop,
                args=(ws,),
                daemon=True,
                name="doubao-stt-recv",
            )
            self._recv_thread.start()

            while not self._stop_event.is_set():
                try:
                    frame = self._frame_queue.get(timeout=0.2)
                except queue.Empty:
                    continue
                if frame is None:
                    break
                ws.send_binary(frame)
        except Exception as e:
            if not self._stop_event.is_set():
                _log.warning("Doubao streaming send error: %s", e, exc_info=True)
                self._notify_error(e)
            self._close_ws()

    def _emit_final_text(self, text: str) -> None:
        cleaned = _postprocess(text) if text else ""
        if not cleaned:
            return
        self._emitted_any_final = True
        if self._on_final:
            self._on_final(cleaned)

    def _emit_partial_text(self, text: str) -> None:
        cleaned = (text or "").strip()
        if cleaned == self._last_partial:
            return
        self._last_partial = cleaned
        if self._on_partial:
            self._on_partial(cleaned)

    def _handle_result_payload(self, payload: dict, is_last_packet: bool) -> None:
        res = payload.get("result") or {}
        full_text = (res.get("text") or "").strip()
        if full_text:
            self._last_full_text = full_text

        utterances = res.get("utterances") or []
        if utterances:
            for idx in range(self._emitted_utterances, len(utterances)):
                utt = utterances[idx] or {}
                utt_text = (utt.get("text") or "").strip()
                if utt.get("definite") or is_last_packet:
                    self._emitted_utterances = idx + 1
                    if utt_text:
                        self._last_partial = ""
                        self._emit_final_text(utt_text)
                else:
                    break

            if not is_last_packet:
                tail_parts = [
                    (u.get("text") or "").strip()
                    for u in utterances[self._emitted_utterances :]
                    if (u.get("text") or "").strip()
                ]
                self._emit_partial_text("".join(tail_parts))
        elif is_last_packet and self._last_full_text and not self._emitted_any_final:
            self._last_partial = ""
            self._emit_final_text(self._last_full_text)
        elif not is_last_packet and full_text:
            self._emit_partial_text(full_text)

    def _recv_loop(self, ws: Any) -> None:
        try:
            while not self._stop_event.is_set():
                try:
                    raw = ws.recv()
                except Exception as e:
                    if not self._stop_event.is_set() and not self._finished_event.is_set():
                        _log.debug("Doubao streaming recv ended: %s", e)
                    break
                if raw is None:
                    break
                if isinstance(raw, str):
                    raw = raw.encode("utf-8")
                msg_type, flags, payload = _parse_ws_response_detail(raw)
                if msg_type == MSG_ERROR:
                    raise RuntimeError(_extract_ws_error(raw))
                is_last_packet = flags in (0x02, 0x03)
                if msg_type == MSG_FULL_SERVER_RESPONSE and payload:
                    self._handle_result_payload(payload, is_last_packet)
                if is_last_packet:
                    self._finished_event.set()
                    break
        except Exception as e:
            if not self._stop_event.is_set():
                _log.warning("Doubao streaming recv error: %s", e, exc_info=True)
                self._notify_error(e)
        finally:
            self._finished_event.set()
            self._close_ws()


# ---------------------------------------------------------------------------
# GenericHTTPSTT – OpenAI-compatible multipart ASR
# ---------------------------------------------------------------------------

class GenericHTTPSTT:
    """通用 HTTP ASR: POST {base_url}/audio/transcriptions with multipart file."""

    def __init__(self, api_base_url: str, api_key: str, model: str,
                 custom_headers: str = ""):
        self.api_base_url = (api_base_url or "").rstrip("/")
        self.api_key = api_key or ""
        self.model = model or ""
        self.custom_headers = custom_headers or ""

    @property
    def model_size(self) -> str:
        return "generic"

    @property
    def is_loaded(self) -> bool:
        return bool(self.api_base_url and self.api_key and self.model)

    @property
    def is_loading(self) -> bool:
        return False

    def load_model(self) -> None:
        pass

    def change_model(self, _model_size: str) -> None:
        pass

    def _extract_text(self, data: Any) -> str:
        if isinstance(data, str):
            return data.strip()
        if not isinstance(data, dict):
            return ""
        for key in ("text", "transcript", "result", "content"):
            value = data.get(key)
            if isinstance(value, str) and value.strip():
                return value.strip()
        result = data.get("result")
        if isinstance(result, dict):
            for key in ("text", "transcript", "content"):
                value = result.get(key)
                if isinstance(value, str) and value.strip():
                    return value.strip()
        return ""

    def transcribe(self, audio: np.ndarray, sample_rate: int = 16000,
                   position: str = "后端开发", language: str = "Python") -> str:
        if not self.api_base_url:
            raise RuntimeError("通用 ASR Base URL 未配置")
        if not self.api_key:
            raise RuntimeError("通用 ASR API Key 未配置")
        if not self.model:
            raise RuntimeError("通用 ASR Model 未配置")

        url = f"{self.api_base_url}/audio/transcriptions"
        wav_bytes = _audio_to_wav_bytes(audio, sample_rate=sample_rate)
        headers = {"Authorization": f"Bearer {self.api_key}"}
        if self.custom_headers.strip():
            try:
                extra = json.loads(self.custom_headers)
                if isinstance(extra, dict):
                    headers.update({k: str(v) for k, v in extra.items()})
            except (json.JSONDecodeError, ValueError):
                for line in self.custom_headers.strip().splitlines():
                    line = line.strip()
                    if ":" in line:
                        k, v = line.split(":", 1)
                        headers[k.strip()] = v.strip()
        files = {"file": ("audio.wav", wav_bytes, "audio/wav")}
        data = {"model": self.model, "response_format": "json"}
        try:
            resp = requests.post(url, headers=headers, files=files, data=data, timeout=(10, 60))
            if resp.status_code >= 400:
                raise RuntimeError(f"HTTP {resp.status_code}: {resp.text[:300]}")
            ctype = resp.headers.get("content-type", "")
            if "json" in ctype.lower():
                payload = resp.json()
            else:
                try:
                    payload = resp.json()
                except Exception:
                    payload = resp.text
            text = self._extract_text(payload)
            return _postprocess(text) if text else ""
        except requests.exceptions.Timeout as e:
            raise RuntimeError(f"通用 ASR 请求超时: {e}") from e
        except requests.exceptions.RequestException as e:
            raise RuntimeError(f"通用 ASR 请求失败: {e}") from e


# ---------------------------------------------------------------------------
# STTEngine – Whisper (local)
# ---------------------------------------------------------------------------

class STTEngine:
    """Speech-to-text engine using faster-whisper."""

    TEMPERATURE_FALLBACK = [0.0, 0.2]

    def __init__(self, model_size: str = "base", language: str = "zh"):
        self.model_size = model_size
        self.language = language
        self._model = None
        self._lock = threading.Lock()
        self._loading = False

    @staticmethod
    def _best_device() -> tuple[str, str]:
        try:
            import torch
            if torch.cuda.is_available():
                return "cuda", "float16"
        except ImportError:
            pass
        return "cpu", "int8"

    def load_model(self):
        with self._lock:
            if self._model is not None:
                return
            self._loading = True
            try:
                from faster_whisper import WhisperModel
                device, compute_type = self._best_device()
                self._model = WhisperModel(
                    self.model_size,
                    device=device,
                    compute_type=compute_type,
                )
            finally:
                self._loading = False

    def change_model(self, model_size: str):
        if model_size == self.model_size and self._model is not None:
            return
        with self._lock:
            self._model = None
            self.model_size = model_size
        self.load_model()

    def transcribe(self, audio: np.ndarray, sample_rate: int = 16000,
                   position: str = "后端开发", language: str = "Python") -> str:
        if self._model is None:
            self.load_model()

        audio_f = audio.astype(np.float32)
        if audio_f.max() > 1.0:
            audio_f = audio_f / 32768.0

        whisper_lang: Optional[str] = None if self.language in ("auto", "zh-en") else self.language
        initial_prompt = _build_initial_prompt(position, language)

        hotwords_list = []
        for key in ["通用", language, position]:
            v = TECH_VOCAB.get(key)
            if v:
                for w in v.split():
                    if w and any(c.isascii() and c.isalpha() for c in w):
                        hotwords_list.append(w)
        hotwords_str = " ".join(dict.fromkeys(hotwords_list))[:900]

        kwargs = dict(
            language=whisper_lang,
            beam_size=3,
            temperature=self.TEMPERATURE_FALLBACK,
            initial_prompt=initial_prompt,
            condition_on_previous_text=False,
            vad_filter=True,
            vad_parameters=dict(
                min_silence_duration_ms=300,
                speech_pad_ms=200,
            ),
            word_timestamps=False,
            no_speech_threshold=0.6,
            log_prob_threshold=-1.0,
        )

        try:
            segments, _ = self._model.transcribe(audio_f, hotwords=hotwords_str, **kwargs)
        except TypeError:
            segments, _ = self._model.transcribe(audio_f, **kwargs)

        texts = []
        for seg in segments:
            text = seg.text.strip()
            if not text:
                continue
            if hasattr(seg, "no_speech_prob") and seg.no_speech_prob > 0.5:
                continue
            texts.append(text)

        return _postprocess(" ".join(texts))

    @property
    def is_loaded(self) -> bool:
        return self._model is not None

    @property
    def is_loading(self) -> bool:
        return self._loading
