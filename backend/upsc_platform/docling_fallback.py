"""Optional Docling OCR for pages with unusable PDF text."""
from io import BytesIO
from pathlib import Path
import shutil

def make_converter():
    from docling.datamodel.base_models import InputFormat
    from docling.datamodel.pipeline_options import PdfPipelineOptions, TesseractCliOcrOptions, OcrMode
    from docling.document_converter import DocumentConverter, PdfFormatOption
    cmd = shutil.which("tesseract")
    if not cmd:
        path = Path("C:/Program Files/Tesseract-OCR/tesseract.exe")
        cmd = str(path) if path.is_file() else "tesseract"
    options = PdfPipelineOptions(do_ocr=True, do_table_structure=False, ocr_options=TesseractCliOcrOptions(lang=["eng"], mode=OcrMode.FULL_PAGE, tesseract_cmd=cmd))
    return DocumentConverter(format_options={InputFormat.PDF: PdfFormatOption(pipeline_options=options)})

def page_candidates(converter, data, page):
    from docling_core.types.io import DocumentStream
    doc = converter.convert(DocumentStream(name="newspaper.pdf", stream=BytesIO(data)), page_range=(page, page)).document
    from .ocr_grouping import Block, group_blocks

    size = doc.pages[page].size
    blocks = []
    for item, _ in doc.iterate_items():
        value = getattr(item, "text", "")
        if not isinstance(value, str) or not value.strip() or not getattr(item, "prov", None):
            continue
        label = getattr(getattr(item, "label", None), "value", "")
        box = item.prov[0].bbox.to_top_left_origin(size.height)
        blocks.append(Block(label, value.strip(), box.l / size.width, box.t / size.height,
                            box.r / size.width, box.b / size.height))
    return group_blocks(blocks, page, size.width, size.height)


def apply_fallback(data, pages, candidates, report=None):
    """Keep original candidates on OCR failures and report page-level outcomes."""
    bad = [p for p in pages if p["needs_ocr"] or p["text"].count("\ufffd") > len(p["text"]) * 0.2]
    if not bad:
        return candidates
    failed = []
    def notify(completed):
        if report:
            report(completed, len(bad), list(failed))
    notify(0)
    try:
        converter = make_converter()
    except Exception:
        import logging
        logging.getLogger(__name__).exception("Docling initialization failed")
        failed.extend(p["page"] for p in bad)
        notify(len(bad))
        return candidates
    for index, page in enumerate(bad, 1):
        try:
            replacement = page_candidates(converter, data, page["page"])
            if not replacement:
                failed.append(page["page"])
            else:
                candidates = [c for c in candidates if c["page"] != page["page"]] + replacement
        except Exception:
            import logging
            logging.getLogger(__name__).exception("Docling page OCR failed")
            failed.append(page["page"])
        notify(index)
    return sorted(candidates, key=lambda c: c["page"])
