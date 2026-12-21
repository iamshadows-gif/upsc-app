from types import SimpleNamespace

import pytest

from upsc_platform import articles


@pytest.mark.parametrize("notice", [
    "शेष पृष्ठ ११ पर", "आगे पेज-11 पर", "पृष्ठ ११ पर जारी", "(शेष पृ. 11 पर)",
    "शेष भाग पृष्ठ संख्या ११ पर", "शेष पृष्ठ 11", "जारी पेज ११ पर",
])
def test_hindi_page_references(notice):
    assert articles._continuation_target(notice) == 11


@pytest.mark.parametrize("notice", ["पृष्ठ ११ से", "पृष्ठ ११ पर", "शेष राशि ११ लाख", "शेष पृष्ठ ११ पर चर्चा"])
def test_backward_links_and_prose_are_not_jumps(notice):
    assert articles._continuation_target(notice) is None


def test_hindi_split_notice_and_printed_page(monkeypatch):
    def line(text, y, size=9):
        return dict(text=text, x=25, y=y, size=size)

    opening = "सरकार ने नई योजना की जानकारी दी। " * 5
    ending = "योजना को अगले महीने लागू किया जाएगा। " * 5
    rows = [
        [line("दिल्ली सरकार की शिक्षा योजना", 700, 24), line(opening.strip(), 650),
         line("शेष", 630), line("पृष्ठ ११", 620), line("पर", 610)],
        [line("११", 790), line("दिल्ली सरकार की शिक्षा योजना जारी", 700, 24),
         line(ending.strip(), 650)],
    ]
    box = SimpleNamespace(width=600, height=800)
    pages = [SimpleNamespace(mediabox=box, rows=row) for row in rows]
    monkeypatch.setattr(articles, "PdfReader", lambda *a, **kw: SimpleNamespace(pages=pages))
    monkeypatch.setattr(articles, "_extract_lines", lambda page: page.rows)
    story, = articles.separate_pdf(b"")
    assert story["source_pages"] == [1, 2]
    assert story["continued_on"] is None
    assert story["text"].splitlines() == [opening.strip(), "", ending.strip()]
