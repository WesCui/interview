import sqlite3
from types import SimpleNamespace

from services import resume_optimizer
from services.storage import knowledge


def _setup_temp_db(tmp_path, monkeypatch):
    db_file = tmp_path / "knowledge_test.db"
    monkeypatch.setattr(knowledge, "DB_PATH", str(db_file))
    knowledge.init_db()
    return db_file


def test_growth_overview_and_mistakes(tmp_path, monkeypatch):
    _setup_temp_db(tmp_path, monkeypatch)
    conn = sqlite3.connect(knowledge.DB_PATH)
    conn.execute(
        "INSERT INTO question_records (qa_id, session_type, question, answer, candidate_answer, score, tags, created_at, bookmarked) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        ("q1", "practice", "Redis RDB vs AOF?", "Snapshot vs log", "My answer", 4.0, '["Redis"]', 1700000000.0, 0),
    )
    conn.execute(
        "INSERT INTO question_records (qa_id, session_type, question, answer, candidate_answer, score, tags, created_at, bookmarked) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        ("q2", "assist", "What is B+ tree?", "Balanced tree", "", 8.5, '["MySQL"]', 1900000000.0, 0),
    )
    conn.commit()
    conn.close()

    overview = knowledge.get_overview(("assist", "practice"))
    assert overview["total_count"] == 2
    assert overview["practice_count"] == 1
    assert overview["assist_count"] == 1
    assert overview["overall_avg"] == 6.2
    assert overview["weak_tags"][0]["tag"] == "Redis"
    assert "Redis" in overview["recommendation"]

    mistakes = knowledge.get_mistakes(("assist", "practice"))
    assert len(mistakes) == 1
    assert mistakes[0]["question"] == "Redis RDB vs AOF?"

    assert knowledge.set_bookmark(2, True) is True
    mistakes_after = knowledge.get_mistakes(("assist", "practice"))
    assert len(mistakes_after) == 2


def test_optimize_resume_structured_parses_json_and_handles_missing_resume(monkeypatch):
    monkeypatch.setattr(
        resume_optimizer,
        "get_config",
        lambda: SimpleNamespace(resume_text="", get_active_model=lambda: SimpleNamespace(model="m")),
    )
    res_empty = resume_optimizer.optimize_resume_structured("JD text")
    assert res_empty["ok"] is False

    monkeypatch.setattr(
        resume_optimizer,
        "get_config",
        lambda: SimpleNamespace(resume_text="做过 Redis 缓存优化", get_active_model=lambda: SimpleNamespace(model="m")),
    )
    monkeypatch.setattr(resume_optimizer, "get_client", lambda: object())
    monkeypatch.setattr(
        resume_optimizer,
        "_non_stream_chat",
        lambda *args, **kwargs: '{"match_score": 82, "hit_keywords": ["Redis"], "missing_keywords": ["K8s"], "suggestions": [{"section": "项目", "original": "优化缓存", "revised": "P99 降低 40%", "reason": "量化"}]}',
    )

    res = resume_optimizer.optimize_resume_structured("熟悉 Redis 和 K8s")
    assert res["ok"] is True
    assert res["match_score"] == 82
    assert res["hit_keywords"] == ["Redis"]
    assert res["missing_keywords"] == ["K8s"]
    assert len(res["suggestions"]) == 1
    assert res["suggestions"][0]["revised"] == "P99 降低 40%"
