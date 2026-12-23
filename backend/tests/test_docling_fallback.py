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
def test_progress_events_stay_in_page_order_with_parallel_pages(monkeypatch):
    # Slow pages later in the document fail last; events must still fire in page order.
    import time
    monkeypatch.setattr(f, "make_converter", lambda: object())
    def convert(converter, data, page):
        time.sleep(0.05 if page != 2 else 0.3)
        if page == 2:
            raise RuntimeError("ocr failed")
        return [{"page": page, "text": f"new-{page}"}]
    monkeypatch.setattr(f, "page_candidates", convert)
    pages = [{"page": i, "needs_ocr": True, "text": ""} for i in range(1, 5)]
    events = []
    result = f.apply_fallback(b"pdf", pages, [{"page": 2, "text": "old"}], lambda *a: events.append(a))
    assert events == [(0, 4, []), (1, 4, []), (2, 4, [2]), (3, 4, [2]), (4, 4, [2])]
    assert result == [{"page": 1, "text": "new-1"}, {"page": 2, "text": "old"},
                      {"page": 3, "text": "new-3"}, {"page": 4, "text": "new-4"}]

def test_serial_worker_is_identical_to_serial_loop(monkeypatch):
    monkeypatch.setenv("UPSC_OCR_WORKERS", "1")
    events = []
    monkeypatch.setattr(f, "make_converter", lambda: object())
    monkeypatch.setattr(f, "page_candidates", lambda converter, data, page: [{"page": page, "text": f"new-{page}"}])
    pages = [{"page": i, "needs_ocr": True, "text": ""} for i in range(1, 4)]
    result = f.apply_fallback(b"pdf", pages, [], lambda *a: events.append(a))
    assert events == [(0, 3, []), (1, 3, []), (2, 3, []), (3, 3, [])]
    assert [c["text"] for c in result] == ["new-1", "new-2", "new-3"]
