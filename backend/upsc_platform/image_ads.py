"""Opt-in page-image OCR for identifying possible advertisements.

Page-level signals are for review and never remove articles automatically.
"""
from functools import lru_cache
import threading

from .advertisements import classify_advertisement


class ImageScanUnavailable(RuntimeError):
    pass


class ImageScanError(ValueError):
    pass


_ocr_lock = threading.Lock()


@lru_cache(maxsize=1)
def _engine():
    try:
        from rapidocr import RapidOCR
        return RapidOCR()
    except ImportError as exc:
        raise ImageScanUnavailable('Install optional dependencies with pip install -e ".[image-ads]".') from exc


def scan_image_page(data: bytes, page_number: int) -> dict:
    try:
        import pypdfium2 as pdfium
        import numpy as np
    except ImportError as exc:
        raise ImageScanUnavailable('Install optional dependencies with pip install -e ".[image-ads]".') from exc
    if page_number < 1:
        raise ImageScanError("Page number must be at least 1.")
    try:
        doc = pdfium.PdfDocument(data)
    except Exception as exc:
        raise ImageScanError("Unable to open the PDF for image analysis.") from exc
    try:
        if page_number > len(doc):
            raise ImageScanError(f"This PDF contains {len(doc)} pages.")
        page = doc[page_number - 1]
        try:
            width, height = page.get_size()
            scale = min(2000 / max(width, height), 2.0)
            bitmap = page.render(scale=scale)
            try:
                img = np.array(bitmap.to_pil().convert("RGB"))
            finally:
                bitmap.close()
        finally:
            page.close()
    finally:
        doc.close()

    try:
        with _ocr_lock:
            result = _engine()(img)
    except ImageScanUnavailable:
        raise
    except Exception as exc:
        raise ImageScanUnavailable("Image OCR could not run. Check the OCR installation and model files.") from exc
    lines = list(result.txts) if result.txts is not None else []
    full_text = " ".join(lines)
    classification = classify_advertisement("", full_text)
    # Do not expose or store a copy of the entire newspaper page.
    evidence = []
    for line in lines:
        result_for_line = classify_advertisement("", line)
        if result_for_line["reasons"]:
            evidence.append({"text": line, "signals": result_for_line["reasons"]})
    return {"page": page_number, "status": "review_recommended" if classification["is_advertisement"] else "no_clear_ad_signals",
            "reasons": classification["reasons"], "evidence": evidence,
            "review_required": True, "method": "page_image_ocr", "text_lines_detected": len(lines),
            "limitation": "Page-level signals may come from different regions. Articles are not automatically removed."}
