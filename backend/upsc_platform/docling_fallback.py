"""Optional Docling OCR for pages with unusable PDF text."""
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from pathlib import Path
import logging
import os
import shutil
import threading

log = logging.getLogger(__name__)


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


def _workers_for(total):
    """Thread pool size for page OCR. Override with UPSC_OCR_WORKERS (1 = old serial loop)."""
    try:
        workers = int(os.environ.get("UPSC_OCR_WORKERS", "4"))
    except ValueError:
        workers = 4
    return max(1, min(workers, total))


def apply_fallback(data, pages, candidates, report=None):
    """Keep original candidates on OCR failures and report page-level outcomes.

    Pages are OCR'd concurrently (bounded by a small thread pool), while progress
    events still fire in page order with the same semantics as before: the caller
    sees one event per page, completed counts every page fully processed (success
    or failure), and failed_pages lists pages that failed or produced no candidates.
    """
    bad = [p for p in pages if p["needs_ocr"] or p["text"].count("\ufffd") > len(p["text"]) * 0.2]
    if not bad:
        return candidates
    total = len(bad)
    failed = []

    def notify(completed):
        if report:
            report(completed, total, list(failed))

    notify(0)
    try:
        make_converter()
    except Exception:
        log.exception("Docling initialization failed")
        failed.extend(p["page"] for p in bad)
        notify(total)
        return candidates

    workers = _workers_for(total)
    results = {}

    # One converter per thread: DocumentConverter is safe to reuse per thread but
    # thread-safety across threads is not documented, so no converter is shared.
    thread_local = threading.local()

    def work(page):
        try:
            converter = getattr(thread_local, "converter", None)
            if converter is None:
                converter = make_converter()
                thread_local.converter = converter
            replacement = page_candidates(converter, data, page["page"])
        except Exception:
            log.exception("Docling page OCR failed")
            return page["page"], None
        if not replacement:
            return page["page"], None
        return page["page"], replacement

    with ThreadPoolExecutor(max_workers=workers) as pool:
        futures = {p["page"]: pool.submit(work, p) for p in bad}
        # Progress events fire in page order, exactly like the serial loop did.
        for i, page in enumerate(bad):
            page_no = page["page"]
            try:
                _, replacement = futures[page_no].result()
            except Exception:
                replacement = None
            if replacement is None:
                failed.append(page_no)
            else:
                results[page_no] = replacement
            notify(i + 1)

    for p in bad:
        replacement = results.get(p["page"])
        if replacement:
            candidates = [c for c in candidates if c["page"] != p["page"]] + replacement
    return sorted(candidates, key=lambda c: c["page"])
