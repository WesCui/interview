from __future__ import annotations

import gzip
import json
import struct
from pathlib import Path
import sys
from types import SimpleNamespace

import numpy as np
import pytest

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from services.stt import engines  # noqa: E402
from services.stt.engines import DoubaoSTT  # noqa: E402


def _server_text_frame(text: str) -> bytes:
    payload = gzip.compress(
        json.dumps({"result": {"text": text}}, ensure_ascii=False).encode("utf-8")
    )
    return (
        bytes([0x00, engines.MSG_FULL_SERVER_RESPONSE << 4, engines.COMPRESSION_GZIP, 0x00])
        + b"\x00\x00\x00\x00"
        + struct.pack(">I", len(payload))
        + payload
    )


def test_doubao_stt_does_not_retry_timeout_before_factory_fallback(monkeypatch):
    calls = {"connect": 0, "sleep": []}

    def fake_create_connection(*_args, **_kwargs):
        calls["connect"] += 1
        raise TimeoutError("timed out")

    monkeypatch.setattr(
        engines,
        "websocket",
        SimpleNamespace(create_connection=fake_create_connection),
    )
    monkeypatch.setattr(engines.time, "sleep", lambda seconds: calls["sleep"].append(seconds))

    engine = DoubaoSTT(api_key="sk-test")

    with pytest.raises(TimeoutError):
        engine.transcribe(np.zeros(1600, dtype=np.float32), sample_rate=16000)

    assert calls["connect"] == 1
    assert calls["sleep"] == []


def test_doubao_stt_leaves_transient_retry_to_factory_fallback(monkeypatch):
    calls = {"connect": 0, "sleep": []}

    class FakeWebSocket:
        def __init__(self):
            self.recv_count = 0

        def send_binary(self, _frame):
            pass

        def settimeout(self, _timeout):
            pass

        def recv(self):
            self.recv_count += 1
            if self.recv_count == 1:
                return _server_text_frame("你好")
            raise TimeoutError("done")

        def close(self):
            pass

    def fake_create_connection(*_args, **_kwargs):
        calls["connect"] += 1
        if calls["connect"] == 1:
            raise ConnectionError("connection reset")
        return FakeWebSocket()

    monkeypatch.setattr(
        engines,
        "websocket",
        SimpleNamespace(create_connection=fake_create_connection),
    )
    monkeypatch.setattr(engines.time, "sleep", lambda seconds: calls["sleep"].append(seconds))

    engine = DoubaoSTT(api_key="sk-test")

    with pytest.raises(ConnectionError):
        engine.transcribe(np.zeros(1600, dtype=np.float32), sample_rate=16000)

    assert calls["connect"] == 1
    assert calls["sleep"] == []


def _server_utterances_frame(text: str, utterances: list[dict], *, flags: int = 0x01) -> bytes:
    payload = gzip.compress(
        json.dumps(
            {"result": {"text": text, "utterances": utterances}},
            ensure_ascii=False,
        ).encode("utf-8")
    )
    return (
        bytes([0x00, (engines.MSG_FULL_SERVER_RESPONSE << 4) | flags, engines.COMPRESSION_GZIP, 0x00])
        + b"\x00\x00\x00\x00"
        + struct.pack(">I", len(payload))
        + payload
    )


def test_doubao_streaming_session_emits_partials_and_definite_finals(monkeypatch):
    sent_frames: list[bytes] = []
    partials: list[str] = []
    finals: list[str] = []
    errors: list[Exception] = []

    server_frames = [
        _server_utterances_frame("你好", [{"text": "你好", "definite": False}], flags=0x01),
        _server_utterances_frame("你好世界。", [{"text": "你好世界。", "definite": True}], flags=0x01),
        _server_utterances_frame(
            "你好世界。Redis",
            [
                {"text": "你好世界。", "definite": True},
                {"text": "Redis", "definite": False},
            ],
            flags=0x01,
        ),
        _server_utterances_frame(
            "你好世界。Redis 持久化？",
            [
                {"text": "你好世界。", "definite": True},
                {"text": "Redis 持久化？", "definite": True},
            ],
            flags=0x03,
        ),
    ]

    class FakeStreamingWS:
        def __init__(self):
            self.idx = 0

        def send_binary(self, frame: bytes):
            sent_frames.append(frame)

        def settimeout(self, _timeout):
            pass

        def recv(self):
            if self.idx < len(server_frames):
                f = server_frames[self.idx]
                self.idx += 1
                return f
            return None

        def close(self):
            pass

    monkeypatch.setattr(
        engines,
        "websocket",
        SimpleNamespace(create_connection=lambda *_a, **_kw: FakeStreamingWS()),
    )

    engine = DoubaoSTT(api_key="sk-test")
    sess = engine.create_streaming_session(
        on_partial=partials.append,
        on_final=finals.append,
        on_error=errors.append,
    )
    sess.start()
    sess.feed_audio(np.ones(3200, dtype=np.float32) * 0.1, sample_rate=16000)
    sess.finish(timeout=2.0)

    assert errors == []
    assert len(sent_frames) >= 2  # initial config frame + audio frame(s)
    assert partials == ["你好", "Redis"]
    assert finals == ["你好世界。", "Redis 持久化？"]
