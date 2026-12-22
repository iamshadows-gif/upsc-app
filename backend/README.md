# UPSC platform backend

This prototype accepts newspaper PDFs, extracts native text page by page and flags pages with little text for later OCR. It also identifies experimental article candidates using headline size and approximate text position. It preserves PDF page numbers in source_pages. An explicit English or Hindi continuation notice (such as शेष पृष्ठ ११ पर) can link to a unique later printed page when the headlines match unambiguously. Unresolved printed targets appear in continued_on. Re-upload older editions to reprocess them. Candidates require human review and can contain missing or mixed text, captions and advertisements. It does not yet run OCR, classify relevance, retrieve PYQs or generate notes. Text order and Hindi extraction quality vary with the PDF's layout and fonts. The OCR flag is a simple character-count heuristic, not a guarantee of extraction quality.

## Run on Windows

```powershell
cd C:\projects\upsc-ai\upsc-platform
python -m venv .venv
.\.venv\Scripts\python -m pip install -e ".[test]"
.\.venv\Scripts\python -m uvicorn upsc_platform.main:app --reload
```

Interactive API documentation is at http://127.0.0.1:8000/docs. Upload a PDF to `POST /api/v1/editions` with multipart fields `file` and `study_language` (`en` or `hi`). Poll `GET /api/v1/jobs/{job_id}`. When ready, inspect `GET /api/v1/editions/{edition_id}/pages` and `GET /api/v1/editions/{edition_id}/article-candidates`. Candidates include the PDF page and a rough headline position in PDF coordinates. The two diagnostic endpoints are additional to the agreed frontend contract. Existing uploads made before this change have no candidates and must be uploaded again. The remaining edition, article, practice and revision endpoints are not implemented yet, so Arena's app should remain in mock mode.

The candidate endpoint hides likely advertisements by default. It reports the count as `excluded_advertisements`. Set `include_ads=true` on that endpoint to inspect all candidates and each item's `ad_filter` reasons. Filtering happens when results are read, so existing candidates are retained and can be reviewed without uploading again. The filter is a text-based heuristic, not a guarantee. It may miss image-only ads and can incorrectly flag an article containing promotional language.

## Check a page image for advertising

Image OCR is an optional, CPU-intensive feature. Install it in the same environment as the server using `.\.venv\Scripts\python -m pip install -e ".[image-ads]"`, then restart the server. In `/docs`, use `POST /api/v1/image-ad-check`, choose a newspaper PDF, and supply its 1-based PDF page number. This renders and scans one page, then returns a review status, promotional signals and short OCR evidence. It does not save the uploaded PDF or OCR text. OCR models load on first use, which can take time. The tool's default OCR model is not validated for Hindi.

The result is a page-level hint. Separate signals can occur in unrelated parts of a page, and an image-based ad can lack detectable text. A negative result does not guarantee that a page has no ads. This check does not yet locate ad boundaries or automatically hide article candidates. Examine the page before making a decision.

The service stores extracted text and job metadata under `data/` by default, configurable using `UPSC_DATA_DIR`. It does not save the original PDFs. Uploads are capped at 100 MiB and 200 pages. Background work runs inside the server process. Restarting interrupts in-flight jobs and they are marked failed at the next startup. Use one server worker for this early prototype.

Run tests with `python -m pytest`. Do not commit newspaper text or personal data.

## Real newspaper frontend

Run this backend on port 8000, then run the frontend at `C:\projects\upsc-ai\upsc-newspaper-frontend-mvp\frontend` with `npm run dev` on port 5173. The frontend's local `.env` selects HTTP mode. The real view uploads PDFs, polls jobs, lists saved editions and opens article candidates. Notes, verified PYQs, practice, accounts and revision are not yet available. Candidates require review.

`GET /api/v1/real/editions`, `GET /api/v1/real/editions/{id}` and `GET /api/v1/real/articles/{id}` expose the extraction results. Publication dates and language are omitted because the ingestion pipeline does not reliably identify them. The filename, PDF page and extracted text are supplied for traceability.


### Optional AI article adapter

By default no AI model runs. To enable a local adapter, set `UPSC_AI_ADAPTER` to `package.module:factory` before starting the backend. The zero-argument factory must return an object with `refine(*, pages, candidates, language)`. It receives copies of extracted page dictionaries, existing article candidates and the requested study language (`en` or `hi`). It returns a list of candidate dictionaries with `page`, `headline`, `text`, `bbox_hint` (two finite coordinates), optional `source_pages` (PDF page numbers including `page`) and optional `continued_on` (printed page number). See `upsc_platform/ai_adapter.py` for validation.

The adapter executes trusted local Python code and may send content elsewhere if its implementation does so. Configure it only when intended. Adapter errors fail the job rather than silently accepting incomplete results. All candidates still require review. A model, model download, OCR and an AI provider are not included. Old uploads are not reprocessed automatically.


## PYQ database foundation

`python -m upsc_platform.pyq_import path/to/questions.json` imports a UTF-8 JSON array into the existing SQLite database. Each record needs `year` (integer), `exam_type` (`prelims` or `mains`), `paper`, `question_number` (string), `language` (`en` or `hi`), `question_text`, `source_title`, `source_url` and `source_page` (1-based PDF page). `options` is an optional array of strings. Only import genuine questions from traceable sources. The database starts empty, and import does not prove authenticity.

Imported entries are pending and hidden from `GET /api/v1/pyqs` and `GET /api/v1/pyqs/{id}`. After checking the question against its cited original source, an operator can mark it verified using SQLite: `UPDATE pyq_questions SET review_status='verified' WHERE id=?`. There is no review UI yet. Import is atomic and duplicate identities are rejected. The listing supports `year`, `exam_type`, `limit` and `offset`. No answers, vector index, retrieval or generation are included.


## Comparing newspaper layouts

Run `python -X utf8 -m upsc_platform.audit_layout "first.pdf" "second.pdf"` in the backend environment. This runs native extraction before ad filtering and the optional AI adapter. It reports article counts, PDF pages involved in joins, and flagged headlines without writing to the jobs database. A joined story contributes to each source page. Pages with no candidates are omitted. Counts alone do not measure accuracy. Check the first and last paragraph, column order and intervening text against each original.

New uploads estimate the dominant text size, baseline spacing and repeated margins. The article API includes review_reasons for short bodies, competing headlines, large gaps or uncertain continuations. An empty list does not verify correctness. All candidates still need review. Older editions retain their previous results. Scanned pages still need OCR.


### OpenRouter setup

Set these values in the backend `.env` file:

```env
OPENROUTER_API_KEY=your_key_here
OPENROUTER_MODEL=google/gemma-4-26b-a4b-it:free
UPSC_AI_ADAPTER=upsc_platform.openrouter_adapter:create_adapter
```

The adapter sends extracted candidate text to OpenRouter for article-boundary review. The PDF itself is not sent. Free model availability and rate limits can change. Check model output against the original newspaper. The Python adapter code is trusted local code. Keep `.env` out of source control.
