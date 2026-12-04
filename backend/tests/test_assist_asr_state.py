from __future__ import annotations

from pathlib import Path
from types import SimpleNamespace
import sys

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from core.session import reset_session  # noqa: E402
from api.assist.asr_state import AssistAsrStateMachine  # noqa: E402


class _Logger:
    def info(self, *args, **kwargs):
        pass


def _cfg(**overrides):
    base = dict(
        auto_detect=True,
        transcription_min_sig_chars=2,
        assist_asr_confirm_window_sec=0.4,
        assist_asr_fast_confirm_sec=0.2,
        assist_asr_group_max_wait_sec=1.0,
        assist_transcription_merge_gap_sec=0,
        assist_transcription_merge_max_sec=12.0,
    )
    base.update(overrides)
    return SimpleNamespace(**base)


def test_question_group_flush_submits_asr_task_with_turn_metadata():
    submitted: list[tuple] = []
    recorded: list[float] = []
    turn_ids = iter([7])
    state = AssistAsrStateMachine(
        broadcast=lambda _data: None,
        submit_answer_task=lambda task: submitted.append(task) or True,
        begin_asr_turn=lambda: next(turn_ids),
        record_asr_turn=recorded.append,
        is_high_churn_submission=lambda _cfg, _now: False,
        logger=_Logger(),
        clock=lambda: 10.0,
    )
    session = reset_session()

    state.handle_auto_detect_asr_text(
        _cfg(),
        session,
        "Redis 持久化讲一下",
        "conversation_mic",
        now_mono=0.0,
    )
    state.try_flush_question_group(_cfg(), session, now_mono=0.45)

    assert len(submitted) == 1
    question_text, image, manual_input, source, meta = submitted[0]
    assert "Redis 持久化讲一下" in question_text
    assert image is None
    assert manual_input is False
    assert source == "conversation_mic"
    assert meta["origin"] == "asr"
    assert meta["asr_turn_id"] == 7
    assert meta["utterances"] == ["Redis 持久化讲一下"]
    assert meta["high_churn_short_answer"] is False
    assert recorded == [10.0]
    assert state.pending_group is None


def test_append_transcription_fragment_broadcasts_and_feeds_auto_detect_when_unmerged():
    broadcasts: list[dict] = []
    state = AssistAsrStateMachine(
        broadcast=broadcasts.append,
        submit_answer_task=lambda _task: True,
        begin_asr_turn=lambda: 1,
        record_asr_turn=lambda _now: None,
        is_high_churn_submission=lambda _cfg, _now: False,
        logger=_Logger(),
        clock=lambda: 10.0,
    )
    session = reset_session()
    session.capture_is_loopback = False

    state.append_transcription_fragment(
        _cfg(assist_transcription_merge_gap_sec=0),
        session,
        "Kafka 如何保证顺序",
        now_mono=3.0,
    )

    assert session.transcription_history == ["Kafka 如何保证顺序"]
    assert broadcasts == [{"type": "transcription", "text": "Kafka 如何保证顺序"}]
    assert state.pending_group is not None
    assert state.pending_group.source == "conversation_mic"
    assert state.pending_group.utterances == ["Kafka 如何保证顺序"]


def test_wait_full_turn_holds_clauses_while_speech_active_and_merges_once_silent():
    broadcasts: list[dict] = []
    submitted: list[tuple] = []
    now_box = [0.0]
    state = AssistAsrStateMachine(
        broadcast=broadcasts.append,
        submit_answer_task=lambda task: submitted.append(task) or True,
        begin_asr_turn=lambda: 1,
        record_asr_turn=lambda _now: None,
        is_high_churn_submission=lambda _cfg, _now: False,
        logger=_Logger(),
        clock=lambda: now_box[0],
    )
    session = reset_session()
    cfg = _cfg(
        assist_wait_full_turn=True,
        assist_transcription_merge_gap_sec=2.0,
        assist_transcription_merge_max_sec=30.0,
    )

    state.append_transcription_fragment(cfg, session, "我们在高并发场景下，", now_mono=0.0, force_flush_tail=False)
    assert submitted == []
    assert session.transcription_history == []
    assert broadcasts[-1] == {"type": "transcription_partial", "text": "我们在高并发场景下，"}

    # Even past merge gap, while interviewer is actively speaking it must hold and not submit half-question
    now_box[0] = 3.0
    state.try_flush_merge_buffer(cfg, session, now_mono=3.0, force=False, speech_active=True)
    state.try_flush_question_group(cfg, session, now_mono=3.0, force=False, speech_active=True)
    assert submitted == []

    # Second clause arrives as speech finishes
    now_box[0] = 4.0
    state.append_transcription_fragment(cfg, session, "Redis 缓存穿透和雪崩怎么处理？", now_mono=4.0, force_flush_tail=False)
    assert submitted == []

    # Before 2.0s pause expires, still held
    now_box[0] = 5.5
    state.try_flush_merge_buffer(cfg, session, now_mono=5.5, force=False, speech_active=False)
    assert submitted == []

    # After 2.0s pause with no active speech, merged turn flushes as one transcript -> one LLM turn
    now_box[0] = 6.1
    state.try_flush_merge_buffer(cfg, session, now_mono=6.1, force=False, speech_active=False)
    assert len(session.transcription_history) == 1
    assert "Redis 缓存穿透和雪崩怎么处理？" in session.transcription_history[0]
    assert "我们在高并发场景下" in session.transcription_history[0]

    now_box[0] = 6.6
    state.try_flush_question_group(cfg, session, now_mono=6.6, force=False, speech_active=False)
    assert len(submitted) == 1
    assert "我们在高并发场景下" in submitted[0][0]
    assert "Redis 缓存穿透和雪崩怎么处理" in submitted[0][0]


def test_wait_full_turn_does_not_split_long_continuous_question_past_12s_legacy_max():
    broadcasts: list[dict] = []
    submitted: list[tuple] = []
    now_box = [0.0]
    state = AssistAsrStateMachine(
        broadcast=broadcasts.append,
        submit_answer_task=lambda task: submitted.append(task) or True,
        begin_asr_turn=lambda: 1,
        record_asr_turn=lambda _now: None,
        is_high_churn_submission=lambda _cfg, _now: False,
        logger=_Logger(),
        clock=lambda: now_box[0],
    )
    session = reset_session()
    cfg = _cfg(
        assist_wait_full_turn=True,
        assist_transcription_merge_gap_sec=2.0,
        assist_transcription_merge_max_sec=12.0,
    )

    state.append_transcription_fragment(
        cfg,
        session,
        "你怎么理解当前基于强化学习的具身智能方法所面临的核心瓶颈请系统性梳理这些问题",
        now_mono=0.0,
        force_flush_tail=False,
        speech_active=True,
    )

    # Past 12s while speaker is STILL speaking (e.g. 13s-14s continuous monologue) -> must NOT flush early!
    now_box[0] = 13.0
    state.try_flush_merge_buffer(cfg, session, now_mono=13.0, force=False, speech_active=True)
    assert session.transcription_history == []
    assert submitted == []

    now_box[0] = 14.0
    state.append_transcription_fragment(
        cfg,
        session,
        "之间的内在关联并解释为什么端到端强化学习很难直接泛化到新任务？",
        now_mono=14.0,
        force_flush_tail=False,
        speech_active=True,
    )
    assert session.transcription_history == []
    assert submitted == []

    # Speaker finishes; 2.1s of silence later -> flushes once as a single complete question
    now_box[0] = 16.1
    state.try_flush_merge_buffer(cfg, session, now_mono=16.1, force=False, speech_active=False)
    assert len(session.transcription_history) == 1
    assert "核心瓶颈" in session.transcription_history[0]
    assert "泛化到新任务" in session.transcription_history[0]

    now_box[0] = 16.6
    state.try_flush_question_group(cfg, session, now_mono=16.6, force=False, speech_active=False)
    assert len(submitted) == 1
    assert "核心瓶颈" in submitted[0][0]
    assert "泛化到新任务" in submitted[0][0]
