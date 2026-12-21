"""OpenRouter article refinement adapter using the Chat Completions API."""
import json
import os
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

DEFAULT_MODEL = "google/gemma-4-26b-a4b-it:free"


def _load_local_env():
    path = os.environ.get("UPSC_ENV_FILE", ".env")
    try:
        lines = open(path, encoding="utf-8")
    except FileNotFoundError:
        return
    with lines:
        for line in lines:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            key, value = key.strip(), value.strip().strip("\"'")
            if key and key not in os.environ:
                os.environ[key] = value


class OpenRouterAdapter:
    def __init__(self, api_key=None, model=None, timeout=90):
        _load_local_env()
        self.api_key = api_key or os.environ.get("OPENROUTER_API_KEY", "").strip()
        self.model = model or os.environ.get("OPENROUTER_MODEL", DEFAULT_MODEL).strip()
        self.timeout = timeout
        if not self.api_key:
            raise ValueError("Set OPENROUTER_API_KEY in the backend .env file")

    def refine(self, *, pages, candidates, language):
        if not candidates:
            return []
        compact = [{k: c.get(k) for k in ("page", "headline", "text", "bbox_hint", "source_pages", "continued_on", "review_reasons")} for c in candidates]
        prompt = (
            "Review newspaper article candidates extracted from PDF geometry. "
            "Keep genuine articles, repair only clear boundary and continuation mistakes, "
            "remove unrelated ads/captions, and preserve the source text faithfully. "
            "Do not invent facts. Join continuation only with strong evidence. "
            "Return ONLY a JSON object with an articles array. Each article must have "
            "page, headline, text, bbox_hint, source_pages, continued_on, review_reasons. "
            "Use PDF page numbers for source_pages and printed page number for continued_on. "
            "Input language is " + language + ". Candidates: " + json.dumps(compact, ensure_ascii=False)
        )
        payload = json.dumps({
            "model": self.model,
            "messages": [{"role": "user", "content": prompt}],
            "response_format": {"type": "json_object"},
            "reasoning": {"enabled": True},
        }).encode("utf-8")
        request = Request("https://openrouter.ai/api/v1/chat/completions", data=payload, headers={
            "Authorization": "Bearer " + self.api_key,
            "Content-Type": "application/json",
        }, method="POST")
        try:
            with urlopen(request, timeout=self.timeout) as response:
                body = json.loads(response.read())
        except HTTPError as exc:
            raise RuntimeError(f"OpenRouter request failed with HTTP {exc.code}") from exc
        except (URLError, TimeoutError, OSError) as exc:
            raise RuntimeError("OpenRouter request failed") from exc
        content = body["choices"][0]["message"].get("content")
        if not isinstance(content, str):
            raise ValueError("OpenRouter returned no article JSON")
        result = json.loads(content)
        if not isinstance(result, dict) or not isinstance(result.get("articles"), list):
            raise ValueError("OpenRouter response must contain an articles array")
        return result["articles"]


def create_adapter():
    return OpenRouterAdapter()
