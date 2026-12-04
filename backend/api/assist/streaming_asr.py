"""True streaming ASR burst driver for the interview assist loop."""

from __future__ import annotations

from collections import deque
import threading
import time
from typing import Any, Callable, Optional

import numpy as np


class StreamingAsrDriver:
    """Manages speech-triggered streaming STT sessions with seamless fallback.

    Keeps a short pre-roll buffer so the first syllable is preserved, opens a
    streaming session as soon as speech energy crosses ``silence_threshold``,
    emits live partial subtitles via ``broadcast``, and immediately publishes
    finalized utterances so the LLM can respond without merge-gap stalls.
    """

    def __init__(
        self,
        *,
        engine: Any,
        session: Any,
        sample_rate: int,
        get_config: Callable[[], Any],
        broadcast: Callable[[dict], None],
        postprocess: Callable[[str], str],
        for_publish: Callable[[str, int], str],
        on_final_publish: Callable[[Any, Any, str, float], None],
        fallback_transcribe: Callable[..., str],
        logger: Any,
        clock: Callable[[], float] = time.monotonic,
        partial_prefix: Optional[Callable[[], str]] = None,
    ):
        self._engine = engine
        self._session = session
        self._sample_rate = sample_rate
        self._get_config = get_config
        self._broadcast = broadcast
        self._postprocess = postprocess
        self._for_publish = for_publish
        self._on_final_publish = on_final_publish
        self._fallback_transcribe = fallback_transcribe
        self._logger = logger
        self._clock = clock
        self._partial_prefix = partial_prefix

        self._lock = threading.RLock()
        self._pre_roll: deque[np.ndarray] = deque(maxlen=4)
        self._active_stream: Any = None
        self._fallback_buf: list[np.ndarray] = []
        self._fallback_samples = 0
        self._last_speech_mono = 0.0
        self._last_partial_mono = 0.0
        self._stream_start_mono = 0.0
        self._last_partial = ""

    @property
    def has_active_stream(self) -> bool:
        with self._lock:
            return self._active_stream is not None

    def is_speech_active(self, now_mono: Optional[float] = None) -> bool:
        """Return True while active speech is detected or within short intra-clause hangover."""
        now = self._clock() if now_mono is None else now_mono
        cfg = self._get_config()
        silence_duration = max(0.5, float(getattr(cfg, "silence_duration", 1.2) or 1.2))
        hold_sec = min(1.0, max(0.35, silence_duration * 0.6))
        with self._lock:
            if self._active_stream is None:
                return False
            last_activity = max(self._last_speech_mono, self._last_partial_mono)
            return last_activity > 0.0 and (now - last_activity) <= hold_sec

    def process_chunk(self, chunk: np.ndarray, energy: float, now_mono: float) -> None:
        cfg = self._get_config()
        threshold = float(getattr(cfg, "silence_threshold", 0.01) or 0.01)
        silence_duration = max(0.5, float(getattr(cfg, "silence_duration", 1.2) or 1.2))
        is_speech = energy > threshold

        with self._lock:
            if is_speech:
                self._last_speech_mono = now_mono
                if self._active_stream is None:
                    self._start_burst_locked(now_mono)
                if self._active_stream is not None:
                    self._active_stream.feed_audio(chunk, self._sample_rate)
                self._append_fallback_locked(chunk)
                return

            if self._active_stream is not None:
                self._active_stream.feed_audio(chunk, self._sample_rate)
                self._append_fallback_locked(chunk)
                if (
                    now_mono - self._last_speech_mono >= silence_duration
                    or now_mono - self._stream_start_mono >= 55.0
                ):
                    self.close_active_burst(flush=True)
            else:
                self._pre_roll.append(chunk)

    def close_active_burst(self, flush: bool = True) -> None:
        with self._lock:
            stream = self._active_stream
            self._active_stream = None
            fallback_chunks = list(self._fallback_buf)
            self._fallback_buf.clear()
            self._fallback_samples = 0
            self._last_partial = ""

        if stream is None:
            return

        try:
            if flush:
                stream.finish(timeout=4.0)
            else:
                stream.abort()
        except Exception as e:
            self._logger.warning("Streaming STT close error: %s", e)
            if flush and fallback_chunks:
                self._run_fallback_chunks(fallback_chunks)
        finally:
            self._clear_partial()
            self._broadcast({"type": "transcribing", "value": False})

    def _append_fallback_locked(self, chunk: np.ndarray) -> None:
        max_samples = self._sample_rate * 60
        if self._fallback_samples < max_samples:
            self._fallback_buf.append(chunk)
            self._fallback_samples += len(chunk)

    def _start_burst_locked(self, now_mono: float) -> None:
        self._stream_start_mono = now_mono
        self._last_partial = ""
        self._last_partial_mono = 0.0
        self._fallback_buf.clear()
        self._fallback_samples = 0

        cfg = self._get_config()
        wait_full_turn = bool(getattr(cfg, "assist_wait_full_turn", True))
        custom_end_win = getattr(cfg, "assist_streaming_end_window_ms", None)
        end_window_size = int(custom_end_win) if custom_end_win else (850 if wait_full_turn else 450)

        stream = self._engine.create_streaming_session(
            on_partial=self._handle_partial,
            on_final=self._handle_final,
            on_error=self._handle_error,
            end_window_size=end_window_size,
        )
        self._active_stream = stream
        self._broadcast({"type": "transcribing", "value": True})
        stream.start()
        for pre in self._pre_roll:
            stream.feed_audio(pre, self._sample_rate)
            self._append_fallback_locked(pre)
        self._pre_roll.clear()

    def _clear_partial(self) -> None:
        self._last_partial = ""
        self._broadcast({"type": "transcription_partial", "text": ""})

    def _handle_partial(self, text: str) -> None:
        cleaned = (text or "").strip()
        if not cleaned:
            return
        prefix = ""
        if self._partial_prefix is not None:
            try:
                prefix = (self._partial_prefix() or "").strip()
            except Exception:
                prefix = ""
        display = f"{prefix} {cleaned}".strip() if prefix else cleaned
        with self._lock:
            self._last_partial_mono = self._clock()
            if display == self._last_partial:
                return
            self._last_partial = display
        self._broadcast({"type": "transcription_partial", "text": display})

    def _handle_final(self, text: str) -> None:
        cfg = self._get_config()
        processed = self._postprocess(text)
        min_sig = getattr(cfg, "transcription_min_sig_chars", 2)
        pub = self._for_publish(processed, min_sig)
        with self._lock:
            self._fallback_buf.clear()
            self._fallback_samples = 0
            self._last_partial = ""
        self._broadcast({"type": "transcription_partial", "text": ""})
        if pub:
            self._logger.info("ASR stream publish=%r", pub[:120])
            self._on_final_publish(cfg, self._session, pub, self._clock())

    def _handle_error(self, exc: Exception) -> None:
        self._logger.warning("Streaming STT runtime error, falling back: %s", exc)
        with self._lock:
            stream = self._active_stream
            self._active_stream = None
            fallback_chunks = list(self._fallback_buf)
            self._fallback_buf.clear()
            self._fallback_samples = 0
        if stream is not None:
            try:
                stream.abort()
            except Exception:
                pass
        self._clear_partial()
        self._broadcast({"type": "transcribing", "value": False})
        if fallback_chunks:
            self._run_fallback_chunks(fallback_chunks)

    def _run_fallback_chunks(self, chunks: list[np.ndarray]) -> None:
        audio = np.concatenate(chunks) if len(chunks) > 1 else chunks[0]
        if len(audio) <= int(self._sample_rate * 0.3):
            return
        cfg = self._get_config()
        try:
            text = self._fallback_transcribe(
                audio,
                self._sample_rate,
                position=cfg.position,
                language=cfg.language,
            )
            processed = self._postprocess(text)
            min_sig = getattr(cfg, "transcription_min_sig_chars", 2)
            pub = self._for_publish(processed, min_sig)
            if pub:
                self._logger.info("ASR fallback publish=%r", pub[:120])
                self._on_final_publish(cfg, self._session, pub, self._clock())
        except Exception as err:
            self._logger.error("ASR fallback transcribe error: %s", err, exc_info=True)
