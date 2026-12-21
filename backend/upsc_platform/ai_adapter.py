"""Optional article refinement adapter. No model is loaded by default."""

import copy
import importlib
import math
import os
from typing import Protocol

from .env_config import load_local_env


class ArticleAdapter(Protocol):
    def refine(self, *, pages: list[dict], candidates: list[dict], language: str) -> list[dict]:
        """Return candidates in the existing extraction format."""
        ...


def refine_candidates(pages: list[dict], candidates: list[dict], language: str) -> list[dict]:
    """Load an explicitly configured adapter and validate its result.

    UPSC_AI_ADAPTER points to a no-argument factory as package.module:factory.
    Failure is propagated to the job so that incomplete output is never silently used.
    """
    load_local_env()
    spec = os.environ.get("UPSC_AI_ADAPTER", "").strip()
    if not spec:
        return candidates
    module, separator, factory = spec.partition(":")
    if not separator or not module or not factory:
        raise ValueError("UPSC_AI_ADAPTER must be package.module:factory")
    adapter = getattr(importlib.import_module(module), factory)()
    result = adapter.refine(pages=copy.deepcopy(pages), candidates=copy.deepcopy(candidates), language=language)
    if not isinstance(result, list):
        raise ValueError("AI adapter must return a list")
    valid_pages = {page["page"] for page in pages}
    for item in result:
        if not isinstance(item, dict):
            raise ValueError("AI adapter candidate must be an object")
        page = item.get("page")
        if type(page) is not int or page not in valid_pages:
            raise ValueError("AI adapter candidate has an invalid page")
        for field in ("headline", "text"):
            if not isinstance(item.get(field), str) or not item[field].strip():
                raise ValueError("AI adapter candidate needs a headline and text")
        bbox = item.get("bbox_hint")
        if not isinstance(bbox, (list, tuple)) or len(bbox) != 2 or any(type(v) not in (int, float) or not math.isfinite(v) for v in bbox):
            raise ValueError("AI adapter candidate needs valid coordinates")
        sources = item.get("source_pages", [page])
        if not isinstance(sources, list) or not sources or page not in sources or any(type(n) is not int or n not in valid_pages for n in sources):
            raise ValueError("AI adapter candidate has invalid source pages")
        reasons = item.get("review_reasons", [])
        if not isinstance(reasons, list) or any(not isinstance(r, str) for r in reasons):
            raise ValueError("AI adapter review reasons must be a list of strings")
        continuation = item.get("continued_on")
        if continuation is not None and (type(continuation) is not int or continuation < 1):
            raise ValueError("AI adapter candidate has an invalid continuation")
    return result
