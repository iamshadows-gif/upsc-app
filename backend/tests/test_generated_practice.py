import io
import json
import pytest
from fastapi.testclient import TestClient
from upsc_platform import main, question_generation as qg

def test_provider_contract(monkeypatch):
    monkeypatch.setenv('OPENROUTER_API_KEY', 'test-key')
    result = {'mcqs': [{'question': 'Question?', 'options': ['A', 'B', 'C', 'D'], 'answer': 2, 'explanation': 'Because.'}], 'mains': ['Discuss.']}
    def send(req, timeout):
        payload = json.loads(req.data)
        assert 'Newspaper text' in payload['messages'][0]['content']
        return io.BytesIO(json.dumps({'choices': [{'message': {'content': json.dumps(result)}}]}).encode())
    monkeypatch.setattr(qg, 'urlopen', send)
    assert qg.generate_practice('Headline', 'Newspaper text', 'en')['mcqs'][0]['answer'] == 2
    result['mcqs'][0]['answer'] = 4
    with pytest.raises(ValueError): qg.generate_practice('Headline', 'Newspaper text', 'en')

def test_endpoint(monkeypatch):
    monkeypatch.setattr(main, 'real_article', lambda ident: {'headline': 'Headline', 'text': 'Article'})
    monkeypatch.setattr(main, 'generate_practice', lambda h, t, l: {'mcqs': [], 'mains': [h, t, l], 'model': 'stub'})
    client = TestClient(main.app)
    assert client.post('/api/v1/real/articles/abc/practice?language=hi').json()['mains'] == ['Headline', 'Article', 'hi']
    assert client.post('/api/v1/real/articles/abc/practice?language=fr').status_code == 422

def test_rate_limit_uses_free_router(monkeypatch):
    monkeypatch.setattr(qg, 'OpenRouterAdapter', type('Adapter', (), {'model': 'primary:free', 'api_key': 'test-key', 'timeout': 1}))
    calls = []
    result = {'mcqs': [{'question': 'Q', 'options': ['A', 'B', 'C', 'D'], 'answer': 0, 'explanation': 'E'}], 'mains': ['Q']}
    def send(req, timeout):
        calls.append(json.loads(req.data)['model'])
        if len(calls) == 1: raise qg.HTTPError(req.full_url, 429, 'busy', {}, None)
        return io.BytesIO(json.dumps({'model': 'fallback:free', 'choices': [{'message': {'content': json.dumps(result)}}]}).encode())
    monkeypatch.setattr(qg, 'urlopen', send)
    assert qg.generate_practice('Headline', 'Article', 'en')['model'] == 'fallback:free'
    assert calls == ['primary:free', 'openrouter/free']