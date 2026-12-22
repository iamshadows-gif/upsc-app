import pytest


@pytest.fixture(autouse=True)
def isolate_local_ai_config(monkeypatch, tmp_path):
    monkeypatch.setenv("UPSC_ENV_FILE", str(tmp_path / "no-local-env"))
    monkeypatch.delenv("UPSC_AI_ADAPTER", raising=False)
