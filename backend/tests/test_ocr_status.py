from upsc_platform import main, docling_fallback as fallback

def test_progress_and_page_failures(monkeypatch):
    pages = [{'page': 1, 'needs_ocr': True, 'text': ''}, {'page': 2, 'needs_ocr': True, 'text': ''}]
    candidates = [{'page': 1, 'text': 'old1'}, {'page': 2, 'text': 'old2'}]
    events = []
    monkeypatch.setattr(fallback, 'make_converter', lambda: object())
    def convert(converter, data, page):
        if page == 2: raise RuntimeError('OCR failed')
        return [{'page': page, 'text': 'new1'}]
    monkeypatch.setattr(fallback, 'page_candidates', convert)
    result = fallback.apply_fallback(b'pdf', pages, candidates, lambda *args: events.append(args))
    assert events == [(0, 2, []), (1, 2, []), (2, 2, [2])]
    assert result == [{'page': 1, 'text': 'new1'}, {'page': 2, 'text': 'old2'}]

def test_job_status_reports_ocr_failures(tmp_path, monkeypatch):
    monkeypatch.setattr(main, 'DATA_DIR', tmp_path)
    monkeypatch.setattr(main, 'DB_PATH', tmp_path / 'jobs.sqlite3')
    with main.connect() as db:
        db.execute('INSERT INTO jobs VALUES (?,?,?,?,?,?,?,?)', ('job', 'queued', 'queued', 0, None, None, 'paper.pdf', 'en'))
    monkeypatch.setattr(main, 'extract_pdf', lambda data: [{'page': 1, 'text': '', 'characters': 0, 'needs_ocr': True}])
    monkeypatch.setattr(main, 'separate_pdf', lambda data: [])
    monkeypatch.setattr(main, 'refine_candidates', lambda pages, candidates, language: candidates)
    monkeypatch.setattr(fallback, 'make_converter', lambda: object())
    monkeypatch.setattr(fallback, 'page_candidates', lambda *args: [])
    main.process_job('job', b'%PDF-', True)
    response = main.job('job')
    assert response['status'] == 'ready'
    assert response['ocr'] == {'completed': 1, 'total': 1, 'failed_pages': [1]}

def test_initialization_error_reports_all_pages(monkeypatch):
    def fail(): raise RuntimeError('unavailable')
    monkeypatch.setattr(fallback, 'make_converter', fail)
    events = []
    fallback.apply_fallback(b'', [{'page': 3, 'needs_ocr': True, 'text': ''}], [], lambda *args: events.append(args))
    assert events == [(0, 1, []), (1, 1, [3])]
