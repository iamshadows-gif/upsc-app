from fastapi.testclient import TestClient
from upsc_platform import main

def test_pyq_generation_only_uses_verified_questions(tmp_path, monkeypatch):
    monkeypatch.setattr(main, 'DATA_DIR', tmp_path)
    monkeypatch.setattr(main, 'DB_PATH', tmp_path / 'test.sqlite3')
    with main.connect(): pass
    with main.connect() as db:
        for ident, status in [('visible', 'verified'), ('hidden', 'pending')]:
            db.execute('''INSERT INTO pyq_questions
              (id,year,exam_type,paper,question_number,language,question_text,options_json,source_title,source_url,source_page,review_status)
              VALUES (?,2025,'prelims','GS I',?,'en','Which question?', '["A", "B", "C", "D"]','Source','https://example.com',1,?)''', (ident, ident, status))
    def generate(headline, text, language, source):
        assert headline == 'GS I' and 'Which question?' in text and '"A"' in text
        assert language == 'hi' and source == 'pyq'
        return {'mcqs': [], 'mains': ['Practice'], 'model': 'test'}
    monkeypatch.setattr(main, 'generate_practice', generate)
    client = TestClient(main.app)
    assert client.post('/api/v1/pyqs/visible/practice?language=hi').status_code == 200
    assert client.post('/api/v1/pyqs/hidden/practice').status_code == 404
    assert client.post('/api/v1/pyqs/missing/practice').status_code == 404
