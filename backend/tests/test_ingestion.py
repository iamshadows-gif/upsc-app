from io import BytesIO

import pytest
from pypdf import PdfWriter

from upsc_platform.ingestion import ExtractionError, extract_pdf


def blank_pdf():
    writer = PdfWriter()
    writer.add_blank_page(width=300, height=400)
    stream = BytesIO()
    writer.write(stream)
    return stream.getvalue()


def test_blank_page_is_flagged_for_ocr():
    assert extract_pdf(blank_pdf()) == [{"page": 1, "text": "", "characters": 0, "needs_ocr": True}]


def test_invalid_pdf_is_rejected():
    with pytest.raises(ExtractionError):
        extract_pdf(b"not a pdf")
    with pytest.raises(ExtractionError):
        extract_pdf(b"%PDF-1.4\nbroken")


def test_extract_text_and_page_number(monkeypatch):
    from upsc_platform import ingestion

    class Page:
        def extract_text(self):
            return "\x00भारत की अर्थव्यवस्था " * 5

    class Reader:
        is_encrypted = False
        pages = [Page()]

    monkeypatch.setattr(ingestion, "PdfReader", lambda *args, **kwargs: Reader())
    page = extract_pdf(b"%PDF-1.4")[0]
    assert page["page"] == 1
    assert "भारत" in page["text"]
    assert "\x00" not in page["text"]
    assert page["needs_ocr"] is False
