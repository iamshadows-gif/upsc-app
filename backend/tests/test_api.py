from fastapi.testclient import TestClient

from upsc_platform import main
from test_ingestion import blank_pdf


def test_upload_and_retrieve_pages(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "DATA_DIR", tmp_path)
    monkeypatch.setattr(main, "DB_PATH", tmp_path / "jobs.sqlite3")
    with TestClient(main.app) as client:
        response = client.post("/api/v1/editions", data={"study_language": "hi"}, files={"file": ("news.pdf", blank_pdf(), "application/pdf")})
        assert response.status_code == 202
        job_id = response.json()["job_id"]
        job = client.get(f"/api/v1/jobs/{job_id}").json()
        assert job["status"] == "ready"
        assert job["stage"] == "articles_detected"
        pages = client.get(f"/api/v1/editions/{job['edition_id']}/pages").json()["pages"]
        assert pages[0]["needs_ocr"] is True
        assert client.get(f"/api/v1/editions/{job['edition_id']}/article-candidates").json()["article_candidates"] == []
        assert client.get("/api/v1/jobs/missing").status_code == 404


def test_validation_and_failed_job(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "DATA_DIR", tmp_path)
    monkeypatch.setattr(main, "DB_PATH", tmp_path / "jobs.sqlite3")
    with TestClient(main.app) as client:
        assert client.post("/api/v1/editions", data={"study_language": "fr"}, files={"file": ("news.pdf", blank_pdf())}).status_code == 422
        assert client.post("/api/v1/editions", data={"study_language": "en"}, files={"file": ("news.pdf", b"bad")}).status_code == 422
        response = client.post("/api/v1/editions", data={"study_language": "en"}, files={"file": ("news.pdf", b"%PDF-1.4\nbroken")})
        assert client.get("/api/v1/jobs/" + response.json()["job_id"]).json()["status"] == "failed"


def test_restart_marks_interrupted_job_failed(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "DATA_DIR", tmp_path)
    monkeypatch.setattr(main, "DB_PATH", tmp_path / "jobs.sqlite3")
    with main.connect() as db:
        db.execute("INSERT INTO jobs VALUES (?,?,?,?,?,?,?,?)", ("old", "processing", "extracting_pages", 10, None, None, "news.pdf", "en"))
    with TestClient(main.app) as client:
        assert client.get("/api/v1/jobs/old").json()["status"] == "failed"


def test_ad_filter_can_be_inspected_without_deleting_candidates(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "DATA_DIR", tmp_path)
    monkeypatch.setattr(main, "DB_PATH", tmp_path / "jobs.sqlite3")
    with TestClient(main.app) as client:
        with main.connect() as db:
            db.execute("INSERT INTO jobs VALUES (?,?,?,?,?,?,?,?)", ("job", "ready", "articles_detected", 100, "edition", None, "test.pdf", "en"))
            db.executemany("INSERT INTO article_candidates VALUES (?,?,?,?,?,?,?)", [
                ("news", "edition", 1, "Monetary policy update", "The bank discusses inflation.", 10, 100),
                ("ad", "edition", 1, "Admissions open", "Register now for the course.", 20, 90),
            ])
        response = client.get("/api/v1/editions/edition/article-candidates").json()
        assert response["excluded_advertisements"] == 1
        assert [item["id"] for item in response["article_candidates"]] == ["news"]
        all_items = client.get("/api/v1/editions/edition/article-candidates?include_ads=true").json()["article_candidates"]
        flagged = next(item for item in all_items if item["id"] == "ad")
        assert flagged["ad_filter"]["is_advertisement"] is True
        assert len(flagged["ad_filter"]["reasons"]) == 2


def test_health(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "DATA_DIR", tmp_path)
    monkeypatch.setattr(main, "DB_PATH", tmp_path / "jobs.sqlite3")
    with TestClient(main.app) as client:
        response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_real_edition_and_article_flow(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "DATA_DIR", tmp_path)
    monkeypatch.setattr(main, "DB_PATH", tmp_path / "jobs.sqlite3")
    monkeypatch.setattr(main, "separate_pdf", lambda data: [
        {"page": 2, "source_pages": [2, 5], "continued_on": 9, "review_reasons": ["unresolved_continuation"], "headline": "A genuine news candidate", "text": "Extracted source text.", "bbox_hint": [10, 200]},
        {"page": 2, "headline": "Admissions open", "text": "Register now for our course.", "bbox_hint": [20, 100]},
    ])
    with TestClient(main.app) as client:
        upload = client.post("/api/v1/editions", data={"study_language": "en"}, files={"file": ("news.pdf", blank_pdf(), "application/pdf")})
        job = client.get("/api/v1/jobs/" + upload.json()["job_id"]).json()
        assert job["status"] == "ready"
        edition_id = job["edition_id"]
        editions = client.get("/api/v1/real/editions").json()["items"]
        assert editions == [{"id": edition_id, "filename": "news.pdf", "candidate_count": 1}]
        edition = client.get("/api/v1/real/editions/" + edition_id).json()
        assert edition["excluded_advertisements"] == 1
        article = client.get("/api/v1/real/articles/" + edition["candidates"][0]["id"]).json()
        diagnostic = client.get(f"/api/v1/editions/{edition_id}/article-candidates").json()
        for item in (article, edition["candidates"][0], diagnostic["article_candidates"][0]):
            assert item["source_pages"] == [2, 5]
            assert item["continued_on"] == 9
            assert item["review_reasons"] == ["unresolved_continuation"]
        assert article["text"] == "Extracted source text."
        assert article["page"] == 2 and article["review_required"] is True
        assert client.get("/api/v1/real/articles/missing").status_code == 404
        with main.connect() as db:
            ad_id = db.execute("SELECT id FROM article_candidates WHERE headline='Admissions open'").fetchone()["id"]
        assert client.get("/api/v1/real/articles/" + ad_id).status_code == 404
