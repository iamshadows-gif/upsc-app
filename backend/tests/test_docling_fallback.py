from upsc_platform import docling_fallback as f

def test_bad_pages_only(monkeypatch):
    pages = [{"page": 1, "needs_ocr": False, "text": "good"}, {"page": 2, "needs_ocr": False, "text": "\ufffd" * 100}]
    old = [{"page": 1, "text": "old"}, {"page": 2, "text": "bad"}]
    monkeypatch.setattr(f, "make_converter", lambda: object())
    monkeypatch.setattr(f, "page_candidates", lambda converter, data, page: [{"page": page, "text": "ocr"}])
    assert f.apply_fallback(b"pdf", pages, old) == [{"page": 1, "text": "old"}, {"page": 2, "text": "ocr"}]

def test_unavailable_docling_preserves_candidates(monkeypatch):
    def fail(): raise RuntimeError("missing")
    monkeypatch.setattr(f, "make_converter", fail)
    old = [{"page": 1, "text": "old"}]
    assert f.apply_fallback(b"pdf", [{"page": 1, "text": "", "needs_ocr": True}], old) == old