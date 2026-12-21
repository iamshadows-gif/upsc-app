import sqlite3
import pytest
from fastapi.testclient import TestClient
from upsc_platform import main
from upsc_platform.pyq_import import import_records


def test_import_review_and_read(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "DATA_DIR", tmp_path)
    monkeypatch.setattr(main, "DB_PATH", tmp_path / "jobs.sqlite3")
    item = {"year": 2020, "exam_type": "prelims", "paper": "GS I", "question_number": "1", "language": "en", "question_text": "Example question?", "options": ["One", "Two"], "source_title": "Example paper", "source_url": "https://example.com/paper.pdf", "source_page": 2}
    assert import_records([item]) == 1
    with TestClient(main.app) as client:
        assert client.get("/api/v1/pyqs").json()["items"] == []
        with main.connect() as db:
            question_id = db.execute("SELECT id FROM pyq_questions").fetchone()[0]
        assert client.get("/api/v1/pyqs/" + question_id).status_code == 404
        with main.connect() as db:
            db.execute("UPDATE pyq_questions SET review_status='verified' WHERE id=?", (question_id,))
        result = client.get("/api/v1/pyqs?year=2020&exam_type=prelims").json()["items"]
        assert len(result) == 1 and result[0]["options"] == ["One", "Two"]
        assert result[0]["source_page"] == 2
        assert client.get("/api/v1/pyqs/" + question_id).json()["question_text"] == item["question_text"]
        assert client.get("/api/v1/pyqs?year=2021").json()["items"] == []
        assert client.get("/api/v1/pyqs?exam_type=other").status_code == 422
    with pytest.raises(sqlite3.IntegrityError):
        import_records([dict(item, question_number="2"), item])
    with main.connect() as db:
        assert db.execute("SELECT count(*) FROM pyq_questions").fetchone()[0] == 1
