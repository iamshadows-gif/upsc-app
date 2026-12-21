import json
from io import BytesIO

import pytest

from upsc_platform.openrouter_adapter import OpenRouterAdapter


def test_loads_env_and_posts_expected_model(monkeypatch, tmp_path):
    (tmp_path / ".env").write_text("OPENROUTER_API_KEY=test-secret\n", encoding="utf8")
    monkeypatch.setenv("UPSC_ENV_FILE", str(tmp_path / ".env"))
    monkeypatch.delenv("OPENROUTER_API_KEY", raising=False)
    monkeypatch.setattr("upsc_platform.openrouter_adapter.urlopen", lambda request, timeout: (
        assert_request(request, timeout)))
    adapter = OpenRouterAdapter()
    result = adapter.refine(pages=[], candidates=[{"page": 1}], language="en")
    assert result[0]["headline"] == "Sample"


def assert_request(request, timeout):
    assert request.full_url == "https://openrouter.ai/api/v1/chat/completions"
    assert request.get_header("Authorization") == "Bearer test-secret"
    assert timeout == 90
    payload = json.loads(request.data)
    assert payload["model"] == "google/gemma-4-26b-a4b-it:free"
    return BytesIO(json.dumps({"choices": [{"message": {"content": '{"articles": [{"page": 1, "headline": "Sample"}]}'}}]}).encode())


def test_missing_key_fails_clearly(monkeypatch, tmp_path):
    monkeypatch.setenv("UPSC_ENV_FILE", str(tmp_path / "missing"))
    monkeypatch.delenv("OPENROUTER_API_KEY", raising=False)
    with pytest.raises(ValueError, match="OPENROUTER_API_KEY"):
        OpenRouterAdapter()
