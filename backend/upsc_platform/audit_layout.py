"""Compare native PDF layout output across papers without creating upload jobs."""
import argparse
from collections import Counter
import json
from pathlib import Path

from .articles import separate_pdf


def audit(path):
    stories = separate_pdf(path.read_bytes())
    return {
        "file": path.name,
        "candidates": len(stories),
        "per_pdf_page": dict(sorted(Counter(p for s in stories for p in s["source_pages"]).items())),
        "joined": [s["source_pages"] for s in stories if len(s["source_pages"]) > 1],
        "flags": [{"page": s["page"], "headline": s["headline"], "reasons": s["review_reasons"]}
                  for s in stories if s["review_reasons"]],
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("papers", nargs="+", type=Path)
    for paper in parser.parse_args().papers:
        print(json.dumps(audit(paper), ensure_ascii=False, indent=2))
