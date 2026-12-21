"""Page-level extraction. Newspaper layout reconstruction is a later stage."""

from io import BytesIO
import unicodedata

from pypdf import PdfReader
from pypdf.errors import PdfReadError

MAX_PAGES = 200
MIN_TEXT_CHARACTERS = 40


class ExtractionError(ValueError):
    pass


def extract_pdf(data: bytes) -> list[dict]:
    if not data.startswith(b"%PDF-"):
        raise ExtractionError("The file does not have a PDF header.")
    try:
        reader = PdfReader(BytesIO(data), strict=False)
        if reader.is_encrypted:
            raise ExtractionError("Password-protected PDFs are not supported.")
        if len(reader.pages) > MAX_PAGES:
            raise ExtractionError(f"PDF exceeds the {MAX_PAGES}-page limit.")
        if not reader.pages:
            raise ExtractionError("The PDF contains no pages.")
        pages = []
        for number, page in enumerate(reader.pages, 1):
            text = unicodedata.normalize("NFC", (page.extract_text() or "").replace("\x00", "")).strip()
            count = sum(c.isalnum() for c in text)
            pages.append({"page": number, "text": text, "characters": count,
                          "needs_ocr": count < MIN_TEXT_CHARACTERS})
        return pages
    except ExtractionError:
        raise
    except (PdfReadError, ValueError, IndexError, KeyError, TypeError, OSError) as exc:
        raise ExtractionError("Unable to read this PDF.") from exc
