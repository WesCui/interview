from __future__ import annotations

from pathlib import Path
import sys
from types import SimpleNamespace

import numpy as np

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from api.assist.streaming_asr import StreamingAsrDriver  # noqa: E402


class _FakeStream:
    def __init__(self, *, on_partial, on_final, on_error, **_kwargs):
        self.on_partial = on_partial
        self.on_final = on_final
        self.on_error = on_error
        self.started = False
        self.fed_samples = 0
        self.finished = False
        self.aborted = False

    def start(self):
        self.started = True

    def feed_audio(self, audio: np.ndarray, sample_rate: int = 16000):
        self.fed_samples += len(audio)

    def finish(self, timeout: float = 4.0):
        self.finished = True

    def abort(self):
        self.aborted = True


def test_streaming_asr_driver_prerolls_emits_partial_and_final():
    broadcasts: list[dict] = []
    published: list[str] = []
    streams: list[_FakeStream] = []

    class FakeEngine:
        def create_streaming_session(self, **kwargs):
            s = _FakeStream(**kwargs)
            streams.append(s)
            return s

    cfg = SimpleNamespace(
        silence_threshold=0.05,
        silence_duration=0.6,
        transcription_min_sig_chars=2,
        position="后端开发",
        language="Python",
    )
    driver = StreamingAsrDriver(
        engine=FakeEngine(),
        session=SimpleNamespace(),
        sample_rate=16000,
        get_config=lambda: cfg,
        broadcast=broadcasts.append,
        postprocess=lambda t: t.strip(),
        for_publish=lambda t, _min: t.strip(),
        on_final_publish=lambda _c, _s, pub, _ts: published.append(pub),
        fallback_transcribe=lambda *_a, **_kw: "",
        logger=SimpleNamespace(info=lambda *a, **k: None, warning=lambda *a, **k: None, error=lambda *a, **k: None),
    )

    silent = np.zeros(1600, dtype=np.float32)
    speech = np.ones(1600, dtype=np.float32) * 0.2

    driver.process_chunk(silent, 0.0, 1.0)
    assert not driver.has_active_stream

    driver.process_chunk(speech, 0.2, 1.2)
    assert driver.has_active_stream
    assert len(streams) == 1
    assert streams[0].started is True
    assert streams[0].fed_samples == 3200  # pre-roll + speech chunk

    streams[0].on_partial("Redis 是什么")
    assert {"type": "transcription_partial", "text": "Redis 是什么"} in broadcasts

    streams[0].on_final("Redis 是什么？")
    assert published == ["Redis 是什么？"]
    assert broadcasts[-1] == {"type": "transcription_partial", "text": ""}

    driver.process_chunk(silent, 0.0, 1.5)
    assert driver.has_active_stream
    driver.process_chunk(silent, 0.0, 1.9)
    assert not driver.has_active_stream
    assert streams[0].finished is True


def test_streaming_asr_driver_falls_back_on_stream_error():
    broadcasts: list[dict] = []
    published: list[str] = []
    streams: list[_FakeStream] = []

    class FakeEngine:
        def create_streaming_session(self, **kwargs):
            s = _FakeStream(**kwargs)
            streams.append(s)
            return s

    cfg = SimpleNamespace(
        silence_threshold=0.05,
        silence_duration=0.6,
        transcription_min_sig_chars=2,
        position="后端开发",
        language="Python",
    )
    driver = StreamingAsrDriver(
        engine=FakeEngine(),
        session=SimpleNamespace(),
        sample_rate=16000,
        get_config=lambda: cfg,
        broadcast=broadcasts.append,
        postprocess=lambda t: t.strip(),
        for_publish=lambda t, _min: t.strip(),
        on_final_publish=lambda _c, _s, pub, _ts: published.append(pub),
        fallback_transcribe=lambda audio, sr, **_kw: "降级识别成功" if len(audio) > 4800 else "",
        logger=SimpleNamespace(info=lambda *a, **k: None, warning=lambda *a, **k: None, error=lambda *a, **k: None),
    )

    speech = np.ones(6400, dtype=np.float32) * 0.2
    driver.process_chunk(speech, 0.2, 1.0)
    streams[0].on_error(RuntimeError("ws dropped"))

    assert not driver.has_active_stream
    assert streams[0].aborted is True
    assert published == ["降级识别成功"]


def test_streaming_asr_driver_speech_active_end_window_and_partial_prefix():
    broadcasts: list[dict] = []
    stream_kwargs: list[dict] = []

    class FakeEngine:
        def create_streaming_session(self, **kwargs):
            stream_kwargs.append(kwargs)
            return _FakeStream(**kwargs)

    now_box = [1.0]
    cfg = SimpleNamespace(
        silence_threshold=0.05,
        silence_duration=2.0,
        transcription_min_sig_chars=2,
        assist_wait_full_turn=True,
        position="后端开发",
        language="Python",
    )
    driver = StreamingAsrDriver(
        engine=FakeEngine(),
        session=SimpleNamespace(),
        sample_rate=16000,
        get_config=lambda: cfg,
        broadcast=broadcasts.append,
        postprocess=lambda t: t.strip(),
        for_publish=lambda t, _min: t.strip(),
        on_final_publish=lambda *_a: None,
        fallback_transcribe=lambda *_a, **_kw: "",
        logger=SimpleNamespace(info=lambda *a, **k: None, warning=lambda *a, **k: None, error=lambda *a, **k: None),
        clock=lambda: now_box[0],
        partial_prefix=lambda: "前置条件说完了，",
    )

    speech = np.ones(1600, dtype=np.float32) * 0.2
    silent = np.zeros(1600, dtype=np.float32)

    driver.process_chunk(speech, 0.2, 1.0)
    assert stream_kwargs[0]["end_window_size"] == 850
    assert driver.is_speech_active(1.0) is True
    assert driver.is_speech_active(1.8) is True

    driver._active_stream.on_partial("具体怎么设计？")
    assert broadcasts[-1] == {"type": "transcription_partial", "text": "前置条件说完了， 具体怎么设计？"}

    # After hold window (~1.0s) with silence, speech is no longer marked active
    driver.process_chunk(silent, 0.0, 2.5)
    assert driver.is_speech_active(2.5) is False
