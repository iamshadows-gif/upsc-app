"""Small API for uploading a newspaper and inspecting extraction jobs."""

import json
import logging
import os
from contextlib import asynccontextmanager, contextmanager
from pathlib import Path
import sqlite3
from uuid import uuid4

from fastapi import BackgroundTasks, FastAPI, File, Form, UploadFile, Query
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from starlette.concurrency import run_in_threadpool

from .ingestion import ExtractionError, extract_pdf
from .articles import separate_pdf
from .ai_adapter import refine_candidates
from .question_generation import generate_practice
from .summary_generation import generate_summary
from .advertisements import classify_advertisement
from .image_ads import ImageScanError, ImageScanUnavailable, scan_image_page

log = logging.getLogger(__name__)
MAX_BYTES = 100 * 1024 * 1024
DATA_DIR = Path(os.environ.get("UPSC_DATA_DIR", "data"))
DB_PATH = DATA_DIR / "jobs.sqlite3"
@asynccontextmanager
async def lifespan(_app):
    with connect() as db:
        db.execute("UPDATE jobs SET status='failed', stage='failed', error='Processing was interrupted. Upload the PDF again.' WHERE status IN ('queued', 'processing')")
    yield


app = FastAPI(title="UPSC Platform", version="0.1.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"], allow_methods=["GET", "POST", "DELETE"], allow_headers=["*"])


@app.get("/health")
def health():
    return {"status": "ok"}


@contextmanager
def connect():
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=30)
    conn.row_factory = sqlite3.Row
    conn.executescript("""CREATE TABLE IF NOT EXISTS jobs (
        id TEXT PRIMARY KEY, status TEXT NOT NULL, stage TEXT NOT NULL,
        progress INTEGER, edition_id TEXT, error TEXT, filename TEXT NOT NULL,
        language TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS job_ocr_status (
        job_id TEXT PRIMARY KEY, completed INTEGER NOT NULL, total INTEGER NOT NULL, failed_pages TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS pages (
        edition_id TEXT NOT NULL, page INTEGER NOT NULL, text TEXT NOT NULL,
        characters INTEGER NOT NULL, needs_ocr INTEGER NOT NULL,
        PRIMARY KEY (edition_id, page));
        CREATE TABLE IF NOT EXISTS pyq_questions (
        id TEXT PRIMARY KEY, year INTEGER NOT NULL CHECK(year BETWEEN 1900 AND 2100),
        exam_type TEXT NOT NULL CHECK(exam_type IN ('prelims','mains')),
        paper TEXT NOT NULL, question_number TEXT NOT NULL, language TEXT NOT NULL CHECK(language IN ('en','hi')),
        question_text TEXT NOT NULL, options_json TEXT, source_title TEXT NOT NULL,
        source_url TEXT NOT NULL, source_page INTEGER NOT NULL CHECK(source_page > 0),
        review_status TEXT NOT NULL DEFAULT 'pending' CHECK(review_status IN ('pending','verified')),
        UNIQUE(year, exam_type, paper, question_number, language));
        CREATE INDEX IF NOT EXISTS idx_pyq_filter ON pyq_questions(review_status, exam_type, year);
        CREATE TABLE IF NOT EXISTS article_reviews (
        article_id TEXT PRIMARY KEY, reasons TEXT NOT NULL, method TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS story_sources (
        article_id TEXT PRIMARY KEY, source_pages TEXT NOT NULL, continued_on INTEGER);
        CREATE TABLE IF NOT EXISTS article_candidates (
        id TEXT PRIMARY KEY, edition_id TEXT NOT NULL, page INTEGER NOT NULL,
        headline TEXT NOT NULL, text TEXT NOT NULL, x REAL NOT NULL, y REAL NOT NULL);""")
    try:
        with conn:
            yield conn
    finally:
        conn.close()


def error(status: int, code: str, message: str, retryable: bool = False):
    return JSONResponse(status_code=status, content={"error": {"code": code, "message": message, "retryable": retryable}})


def process_job(job_id: str, data: bytes, english_pdf: bool = False):

    try:
        with connect() as db:
            db.execute("UPDATE jobs SET status=?,stage=?,progress=? WHERE id=?", ("processing", "extracting_pages", 10, job_id))
        pages = extract_pdf(data)
        with connect() as db:
            db.execute("UPDATE jobs SET stage=?,progress=? WHERE id=?", ("separating_articles", 55, job_id))
        candidates = separate_pdf(data)
        with connect() as db:
            language = db.execute("SELECT language FROM jobs WHERE id=?", (job_id,)).fetchone()["language"]
        refinement_warning = None
        refined = False
        try:
            candidates = refine_candidates(pages, candidates, language)
            refined = bool(os.environ.get("UPSC_AI_ADAPTER", "").strip())
        except RuntimeError as exc:
            if str(exc) != "OpenRouter request failed with HTTP 429":
                raise
            log.warning("OpenRouter rate limit for job %s; continuing without AI refinement", job_id)
            refinement_warning = "OpenRouter rate limit reached. Articles were extracted without AI refinement and need review."
            for candidate in candidates:
                candidate.setdefault("review_reasons", []).append("AI refinement unavailable due to OpenRouter rate limit")
        if english_pdf:
            from .docling_fallback import apply_fallback
            def report_ocr(completed, total, failed_pages):
                with connect() as db:
                    db.execute("INSERT OR REPLACE INTO job_ocr_status VALUES (?,?,?,?)", (job_id, completed, total, json.dumps(failed_pages)))
                    db.execute("UPDATE jobs SET stage=?,progress=? WHERE id=?", ("ocr_pages", 60 + (35 * completed // total), job_id))
            candidates = apply_fallback(data, pages, candidates, report=report_ocr)
        with connect() as db:
            db.executemany("INSERT INTO pages VALUES (?,?,?,?,?)", [(job_id, p["page"], p["text"], p["characters"], int(p["needs_ocr"])) for p in pages])
            method = "ai_adapter" if refined else "adaptive_layout"
            for c in candidates:
                article_id = str(uuid4())
                db.execute("INSERT INTO article_candidates VALUES (?,?,?,?,?,?,?)",
                           (article_id, job_id, c["page"], c["headline"], c["text"], *c["bbox_hint"]))
                db.execute("INSERT INTO article_reviews VALUES (?,?,?)",
                           (article_id, json.dumps(c.get("review_reasons", [])), ("docling_ocr" if c.get("method") == "docling_ocr" else method)))
                db.execute("INSERT INTO story_sources VALUES (?,?,?)",
                           (article_id, json.dumps(c.get("source_pages", [c["page"]])), c.get("continued_on")))
            db.execute("UPDATE jobs SET status=?,stage=?,progress=?,edition_id=?,error=? WHERE id=?", ("ready", "articles_detected", 100, job_id, refinement_warning, job_id))
    except Exception as exc:
        log.exception("PDF extraction failed for job %s", job_id)
        message = str(exc) if isinstance(exc, ExtractionError) else "An internal extraction error occurred."
        with connect() as db:
            db.execute("UPDATE jobs SET status=?,stage=?,error=? WHERE id=?", ("failed", "failed", message, job_id))


@app.post("/api/v1/editions", status_code=202)
async def upload(background_tasks: BackgroundTasks, file: UploadFile = File(...), study_language: str = Form(...), english_pdf: bool = Form(False)):
    if study_language not in {"en", "hi"}:
        return error(422, "invalid_language", "Study language must be en or hi.")
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        return error(422, "invalid_file", "Choose a PDF file.")
    data = await file.read(MAX_BYTES + 1)
    await file.close()
    if len(data) > MAX_BYTES:
        return error(413, "file_too_large", "PDF must be at most 100 MiB.")
    if not data or not data.startswith(b"%PDF-"):
        return error(422, "invalid_file", "Choose a non-empty PDF file.")
    job_id = str(uuid4())
    with connect() as db:
        db.execute("INSERT INTO jobs VALUES (?,?,?,?,?,?,?,?)", (job_id, "queued", "queued", 0, None, None, Path(file.filename).name, study_language))
    background_tasks.add_task(process_job, job_id, data, english_pdf)
    return {"job_id": job_id}


@app.post("/api/v1/image-ad-check")
async def image_ad_check(file: UploadFile = File(...), page_number: int = Form(...)):
    """Check one rendered PDF page for advertising signals using OCR."""
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        await file.close()
        return error(422, "invalid_file", "Choose a PDF file.")
    data = await file.read(MAX_BYTES + 1)
    await file.close()
    if len(data) > MAX_BYTES:
        return error(413, "file_too_large", "PDF must be at most 100 MiB.")
    if not data.startswith(b"%PDF-"):
        return error(422, "invalid_file", "Choose a non-empty PDF file.")
    try:
        return await run_in_threadpool(scan_image_page, data, page_number)
    except ImageScanError as exc:
        return error(422, "image_scan_error", str(exc))
    except ImageScanUnavailable as exc:
        return error(503, "image_scan_unavailable", str(exc), True)


@app.get("/api/v1/jobs/{job_id}")
def job(job_id: str):
    with connect() as db:
        row = db.execute("SELECT status,stage,progress,edition_id,error FROM jobs WHERE id=?", (job_id,)).fetchone()
        ocr = db.execute("SELECT completed,total,failed_pages FROM job_ocr_status WHERE job_id=?", (job_id,)).fetchone()
    if row is None:
        return error(404, "not_found", "Job not found.")
    result = dict(row)
    if ocr:
        result["ocr"] = {"completed": ocr["completed"], "total": ocr["total"], "failed_pages": json.loads(ocr["failed_pages"])}
    result["error"] = {"code": "extraction_failed", "message": result["error"], "retryable": False} if result["error"] else None
    return result


@app.get("/api/v1/editions/{edition_id}/pages")
def pages(edition_id: str):
    with connect() as db:
        job_row = db.execute("SELECT status FROM jobs WHERE edition_id=?", (edition_id,)).fetchone()
        if not job_row:
            return error(404, "not_found", "Extracted edition not found.")
        rows = db.execute("SELECT page,text,characters,needs_ocr FROM pages WHERE edition_id=? ORDER BY page", (edition_id,)).fetchall()
    items = [dict(row) for row in rows]
    for item in items:
        item["needs_ocr"] = bool(item["needs_ocr"])
    return {"edition_id": edition_id, "pages": items}


@app.get("/api/v1/editions/{edition_id}/article-candidates")
def article_candidates(edition_id: str, include_ads: bool = False):
    with connect() as db:
        if not db.execute("SELECT 1 FROM jobs WHERE edition_id=?", (edition_id,)).fetchone():
            return error(404, "not_found", "Extracted edition not found.")
        rows = db.execute("SELECT a.*,s.source_pages,s.continued_on,r.reasons,r.method FROM article_candidates a LEFT JOIN story_sources s ON s.article_id=a.id LEFT JOIN article_reviews r ON r.article_id=a.id WHERE edition_id=? ORDER BY page,y DESC,x", (edition_id,)).fetchall()
    items = []
    excluded_ads = 0
    for row in rows:
        item = dict(row)
        item.pop("reasons")
        item.update(_sources(row))
        classification = classify_advertisement(item["headline"], item["text"])
        if classification["is_advertisement"]:
            excluded_ads += 1
            if not include_ads:
                continue
        item["bbox_hint"] = [item.pop("x"), item.pop("y")]
        item.update(review_required=True, ad_filter=classification)
        items.append(item)
    return {"edition_id": edition_id, "article_candidates": items, "excluded_advertisements": excluded_ads}


def _sources(row):
    return {"source_pages": json.loads(row["source_pages"]) if row["source_pages"] else [row["page"]],
            "continued_on": row["continued_on"],
            "method": row["method"] or "pdf_layout_heuristic",
            "review_required": True,
            "review_reasons": json.loads(row["reasons"] or "[]")}


def _visible_candidates(rows):
    return [dict(row) for row in rows if not classify_advertisement(row["headline"], row["text"])["is_advertisement"]]


def delete_edition_data(db, edition_ids):
    for edition_id in edition_ids:
        db.execute("DELETE FROM article_reviews WHERE article_id IN (SELECT id FROM article_candidates WHERE edition_id=?)", (edition_id,))
        db.execute("DELETE FROM story_sources WHERE article_id IN (SELECT id FROM article_candidates WHERE edition_id=?)", (edition_id,))
        db.execute("DELETE FROM article_candidates WHERE edition_id=?", (edition_id,))
        db.execute("DELETE FROM pages WHERE edition_id=?", (edition_id,))
        db.execute("DELETE FROM job_ocr_status WHERE job_id IN (SELECT id FROM jobs WHERE edition_id=?)", (edition_id,))
        db.execute("DELETE FROM jobs WHERE edition_id=? AND status='ready'", (edition_id,))


@app.delete("/api/v1/real/editions")
def delete_all_editions():
    with connect() as db:
        ids = [row["edition_id"] for row in db.execute("SELECT edition_id FROM jobs WHERE status='ready' AND edition_id IS NOT NULL")]
        delete_edition_data(db, ids)
    return {"deleted": len(ids)}


@app.delete("/api/v1/real/editions/{edition_id}")
def delete_edition(edition_id: str):
    with connect() as db:
        if not db.execute("SELECT 1 FROM jobs WHERE edition_id=? AND status='ready'", (edition_id,)).fetchone():
            return error(404, "not_found", "Newspaper not found.")
        delete_edition_data(db, [edition_id])
    return {"deleted": 1}


@app.get("/api/v1/real/editions")
def real_editions():
    with connect() as db:
        jobs = db.execute("SELECT edition_id,filename FROM jobs WHERE status='ready' ORDER BY rowid DESC").fetchall()
        items = []
        for job_row in jobs:
            candidates = db.execute("SELECT headline,text FROM article_candidates WHERE edition_id=?", (job_row["edition_id"],)).fetchall()
            items.append({"id": job_row["edition_id"], "filename": job_row["filename"],
                          "candidate_count": len(_visible_candidates(candidates))})
    return {"items": items}


@app.get("/api/v1/real/editions/{edition_id}")
def real_edition(edition_id: str):
    with connect() as db:
        job_row = db.execute("SELECT edition_id,filename FROM jobs WHERE edition_id=? AND status='ready'", (edition_id,)).fetchone()
        if not job_row:
            return error(404, "not_found", "Edition not found.")
        ocr = db.execute("SELECT completed,total,failed_pages FROM job_ocr_status WHERE job_id=?", (edition_id,)).fetchone()
        rows = db.execute("SELECT a.*,s.source_pages,s.continued_on,r.reasons,r.method FROM article_candidates a LEFT JOIN story_sources s ON s.article_id=a.id LEFT JOIN article_reviews r ON r.article_id=a.id WHERE edition_id=? ORDER BY page,y DESC,x", (edition_id,)).fetchall()
    candidates = _visible_candidates(rows)
    result = {"id": edition_id, "filename": job_row["filename"],
            "candidates": [{"id": row["id"], "page": row["page"], "headline": row["headline"], **_sources(row)} for row in candidates],
            "excluded_advertisements": len(rows) - len(candidates)}
    if ocr:
        result["ocr"] = {"completed": ocr["completed"], "total": ocr["total"], "failed_pages": json.loads(ocr["failed_pages"])}
    return result


@app.get("/api/v1/real/articles/{article_id}")
def real_article(article_id: str):
    with connect() as db:
        row = db.execute("""SELECT a.id,a.edition_id,a.page,a.headline,a.text,j.filename,s.source_pages,s.continued_on,r.reasons,r.method
            FROM article_candidates a JOIN jobs j ON a.edition_id=j.edition_id
            LEFT JOIN story_sources s ON s.article_id=a.id LEFT JOIN article_reviews r ON r.article_id=a.id WHERE a.id=? AND j.status='ready'""", (article_id,)).fetchone()
    if not row or classify_advertisement(row["headline"], row["text"])["is_advertisement"]:
        return error(404, "not_found", "Article candidate not found.")
    item = dict(row)
    item.pop("reasons")
    return {**item, **_sources(row)}


@app.post("/api/v1/real/articles/{article_id}/summary")
def real_article_summary(article_id: str, language: str = Query("en", pattern="^(en|hi)$")):
    article = real_article(article_id)
    if isinstance(article, JSONResponse):
        return article
    try:
        return generate_summary(article["headline"], article["text"], language)
    except ValueError as exc:
        return error(502, "generation_error", str(exc), True)
    except RuntimeError as exc:
        return error(502, "provider_error", str(exc), True)


@app.post("/api/v1/real/articles/{article_id}/practice")
def real_article_practice(article_id: str, language: str = Query("en", pattern="^(en|hi)$")):
    article = real_article(article_id)
    if isinstance(article, JSONResponse): return article
    try:
        return generate_practice(article["headline"], article["text"], language)
    except ValueError as exc:
        return error(502, "generation_error", str(exc), True)
    except RuntimeError as exc:
        return error(502, "provider_error", str(exc), True)


@app.get("/api/v1/pyqs")
def list_pyqs(year: int | None = None, exam_type: str | None = None,
              limit: int = Query(20, ge=1, le=100), offset: int = Query(0, ge=0)):
    filters, values = ["review_status = 'verified'"], []
    if year is not None:
        filters.append("year = ?")
        values.append(year)
    if exam_type is not None:
        if exam_type not in {"prelims", "mains"}:
            return error(422, "invalid_exam_type", "Exam type must be prelims or mains.")
        filters.append("exam_type = ?")
        values.append(exam_type)
    with connect() as db:
        rows = db.execute("SELECT * FROM pyq_questions WHERE " + " AND ".join(filters) +
                          " ORDER BY year DESC, paper, question_number, language LIMIT ? OFFSET ?",
                          (*values, limit, offset)).fetchall()
    return {"items": [_pyq_record(row) for row in rows], "limit": limit, "offset": offset}


def _pyq_record(row):
    item = dict(row)
    options = item.pop("options_json")
    item["options"] = json.loads(options) if options else None
    return item


@app.post("/api/v1/pyqs/{question_id}/practice")
def pyq_practice(question_id: str, language: str = Query("en", pattern="^(en|hi)$")):
    with connect() as db:
        row = db.execute("SELECT question_text,options_json,paper FROM pyq_questions WHERE id=? AND review_status='verified'", (question_id,)).fetchone()
    if not row:
        return error(404, "not_found", "PYQ not found.")
    text = row["question_text"]
    if row["options_json"]:
        text += "\nOptions: " + row["options_json"]
    try:
        return generate_practice(row["paper"], text, language, source="pyq")
    except ValueError as exc:
        return error(502, "generation_error", str(exc), True)
    except RuntimeError as exc:
        return error(502, "provider_error", str(exc), True)


@app.get("/api/v1/pyqs/{question_id}")
def get_pyq(question_id: str):
    with connect() as db:
        row = db.execute("SELECT * FROM pyq_questions WHERE id=? AND review_status='verified'", (question_id,)).fetchone()
    return _pyq_record(row) if row else error(404, "not_found", "PYQ not found.")
