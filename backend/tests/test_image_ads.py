from fastapi.testclient import TestClient

from upsc_platform import main
from upsc_platform.image_ads import ImageScanError, ImageScanUnavailable


def test_image_scan_api_and_validation(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "DATA_DIR", tmp_path)
    monkeypatch.setattr(main, "DB_PATH", tmp_path / "jobs.sqlite3")
    monkeypatch.setattr(main, "scan_image_page", lambda data, page: {"page": page, "status": "review_recommended", "review_required": True})
    with TestClient(main.app) as client:
        result = client.post("/api/v1/image-ad-check", data={"page_number": 2}, files={"file": ("paper.pdf", b"%PDF-test", "application/pdf")})
        assert result.status_code == 200
        assert result.json()["page"] == 2
        assert result.json()["review_required"] is True
        assert client.post("/api/v1/image-ad-check", data={"page_number": 1}, files={"file": ("paper.pdf", b"bad")}).status_code == 422


def test_ocr_failure_is_explicit(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "DATA_DIR", tmp_path)
    monkeypatch.setattr(main, "DB_PATH", tmp_path / "jobs.sqlite3")
    def unavailable(data, page):
        raise ImageScanUnavailable("OCR unavailable")
    monkeypatch.setattr(main, "scan_image_page", unavailable)
    with TestClient(main.app) as client:
        result = client.post("/api/v1/image-ad-check", data={"page_number": 1}, files={"file": ("paper.pdf", b"%PDF-test")})
        assert result.status_code == 503
        assert result.json()["error"]["code"] == "image_scan_unavailable"
