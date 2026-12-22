import sys
from types import ModuleType

import pytest
from fastapi.testclient import TestClient

from upsc_platform import main
from upsc_platform.ai_adapter import refine_candidates
from test_ingestion import blank_pdf


def install_adapter(monkeypatch, refine):
    module = ModuleType("test_custom_adapter")
    module.factory = lambda: type("Adapter", (), {"refine": staticmethod(refine)})()
    monkeypatch.setitem(sys.modules, module.__name__, module)
    monkeypatch.setenv("UPSC_AI_ADAPTER", module.__name__ + ":factory")


def test_default_keeps_existing_candidates(monkeypatch):
    monkeypatch.delenv("UPSC_AI_ADAPTER", raising=False)
    candidates = [{"text": "original"}]
    assert refine_candidates([], candidates, "en") == candidates


def test_configured_adapter_runs_in_upload_and_persists_result(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "DATA_DIR", tmp_path)
    monkeypatch.setattr(main, "DB_PATH", tmp_path / "jobs.sqlite3")
    monkeypatch.setattr(main, "separate_pdf", lambda data: [])
    def refine(*, pages, candidates, language):
        assert language == "en" and len(pages) == 1 and candidates == []
        return [{"page": 1, "headline": "Adapter headline", "text": "Adapter result", "bbox_hint": [10, 20], "source_pages": [1]}]
    install_adapter(monkeypatch, refine)
    with TestClient(main.app) as client:
        job_id = client.post("/api/v1/editions", data={"study_language": "en"}, files={"file": ("news.pdf", blank_pdf())}).json()["job_id"]
        job = client.get("/api/v1/jobs/" + job_id).json()
        assert job["status"] == "ready"
        items = client.get("/api/v1/editions/" + job["edition_id"] + "/article-candidates").json()["article_candidates"]
        assert items[0]["headline"] == "Adapter headline"
        assert items[0]["text"] == "Adapter result"


def test_invalid_adapter_output_fails_job(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "DATA_DIR", tmp_path)
    monkeypatch.setattr(main, "DB_PATH", tmp_path / "jobs.sqlite3")
    install_adapter(monkeypatch, lambda **kwargs: [{"page": 99}])
    with TestClient(main.app) as client:
        job_id = client.post("/api/v1/editions", data={"study_language": "en"}, files={"file": ("news.pdf", blank_pdf())}).json()["job_id"]
        assert client.get("/api/v1/jobs/" + job_id).json()["status"] == "failed"


def test_adapter_cannot_mutate_original_input(monkeypatch):
    pages = [{"page": 1, "text": "original"}]
    candidates = [{"page": 1, "headline": "Original", "text": "Original", "bbox_hint": [1, 2]}]
    def refine(**kwargs):
        kwargs["pages"][0]["text"] = "changed"
        kwargs["candidates"][0]["text"] = "changed"
        return kwargs["candidates"]
    install_adapter(monkeypatch, refine)
    assert refine_candidates(pages, candidates, "en")[0]["text"] == "changed"
    assert pages[0]["text"] == candidates[0]["text"].lower() == "original"


def test_adapter_selected_from_env_file(monkeypatch, tmp_path):
    monkeypatch.delenv("UPSC_AI_ADAPTER", raising=False)
    env_file = tmp_path / ".env"
    env_file.write_text("UPSC_AI_ADAPTER=test_custom_adapter:factory\n", encoding="utf8")
    monkeypatch.setenv("UPSC_ENV_FILE", str(env_file))
    module = ModuleType("test_custom_adapter")
    module.factory = lambda: type("Adapter", (), {"refine": staticmethod(lambda **kwargs: [])})()
    monkeypatch.setitem(sys.modules, module.__name__, module)
    assert refine_candidates([], [{"text": "old"}], "en") == []
