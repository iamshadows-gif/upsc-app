# HANDOFF — frontend → Codex

Scope delivered: the complete student-facing app in `frontend/`, running against `MockClient` with no backend. `HttpClient` implements contract v1 and is unit-tested against a mocked `fetch`. **It has not been run against a real server.**

## 1. Setup

```bash
cd frontend
npm ci
npm run lint && npm run typecheck && npm run test && npm run build
npm run dev            # mock mode, http://localhost:5173
```

Supported Node: **>= 20.19** (verified on v20.20.2, npm 10.8.2).

## 2. Routes (HashRouter, e.g. `/#/edition/ed_demo_en`)

| Route | Screen |
| --- | --- |
| `/` | Today: edition stats, sample/latest edition, upload |
| `/edition/:editionId` | Ranked headlines, search + filters (kept in URL and `sessionStorage`) |
| `/article/:articleId` | Article detail, save/unsave, citations |
| `/article/:articleId/pyqs` | Verified PYQs only |
| `/article/:articleId/practice` | Generated MCQs + Mains drafts |
| `/article/:articleId/cards` | Article flashcards (same review flow) |
| `/revision` | Due cards |
| `/progress` | Accuracy, weak topics, due count |
| `/saved` | Saved articles |
| `/demo` | Mock scenarios, walkthrough, reset (mock mode only) |

## 3. API types and examples

Types: `src/types/api.ts` (snake_case, exactly as the contract). Client interface: `src/api/studyClient.ts`. HTTP implementation: `src/api/httpClient.ts`. Every call takes an `AbortSignal`.

```http
POST /api/v1/editions            multipart: file=<pdf>, study_language=hi
202  {"job_id":"job_123"}

GET  /api/v1/jobs/job_123
200  {"status":"processing","stage":"finding_articles","progress":55,"edition_id":null,"error":null}
200  {"status":"ready","stage":"done","progress":100,"edition_id":"ed_1","error":null}
200  {"status":"failed","stage":"extraction","progress":null,"edition_id":null,
      "error":{"code":"extraction_failed","message":"…","retryable":true}}

GET  /api/v1/editions/ed_1
200  {"edition":{"id":"ed_1","publication":"…","date":"2026-01-16","language":"en","article_count":4},
      "articles":[{"id":"art_1","edition_id":"ed_1","title":{"en":"…","hi":"…"},"subject":"Economy",
        "gs_papers":["GS3"],"topic":{"en":"…"},"relevance":"high","reason":{"en":"…"},
        "source":{"id":"s1","kind":"newspaper_page","title":"…","page":6,"url":null}}]}

POST /api/v1/attempts            {"attempt_id":"att_1","question_id":"q1","selected_index":0}
200  {"correct":true,"correct_index":0,"explanation":{"en":"…"},"sources":[…]}

POST /api/v1/reviews             {"review_id":"rev_1","card_id":"c1","rating":"good"}
200  {"next_due_at":"2026-03-05T10:00:00Z"}

PUT|DELETE /api/v1/bookmarks/art_1     → 204 (empty body)

error 4xx/5xx:  {"error":{"code":"…","message":"…","retryable":false}}
```

Error handling: invalid file (client-side and 422), 413, 422, network failure and 5xx are mapped to translated messages (`src/lib/errors.ts`). Server `message` text is only shown as secondary detail. Non-JSON error bodies (e.g. proxy HTML) are handled. `attempt_id` and `review_id` are generated once per question/card on screen and reused on retries.

## 4. Environment variables

| Variable | Default | Notes |
| --- | --- | --- |
| `VITE_DATA_MODE` | `mock` | `mock` or `http` |
| `VITE_API_BASE_URL` | `http://127.0.0.1:8000/api/v1` | http mode only; trailing slash tolerated |

Nothing secret is read or bundled.

## 5. Mock-only behaviour (all inside `src/mocks/`)

- All content is illustrative: publications, dates (`2026-01-15/16`), page numbers, "NCERT" passages (clearly marked placeholders, `source.kind = "illustrative"`, null URL) and static facts written for the demo. Verify static facts before reuse.
- A persistent **Demo** badge/banner is shown whenever `MockClient` is active.
- Upload: file is never read, stored or sent. Job lifecycle is poll-count based (queued → processing → ready in 4 polls) and always resolves to the English demo edition `ed_demo_en`. Jobs do not survive a reload.
- Correct answers/explanations live in `src/mocks/fixtures.ts` (`ANSWER_KEY`), used only by `MockClient.submitAttempt`. They are not in any question payload.
- Attempts are idempotent per `attempt_id`; reviews per `review_id`. Next review dates are `now + {again:1, hard:2, good:4, easy:7}` days. Cards start due at `2020-01-01T00:00:00Z`.
- The fixtures contain **no verified PYQs** (they must not pass invented exam questions off as real). Each repo-rate article carries one `verified:false` candidate to exercise the exclusion path. The `pyq_preview` / `missing_key` scenarios inject two synthetic verified records (`src/mocks/syntheticPyqs.ts`, year 2099, "not a real exam") for layout checks; tests use the same module.
- Scenarios: see README table (`upload_failure`, `slow_job`, `stuck_job`, `empty_edition`, `missing_translation`, `no_pyq`, `pyq_preview`, `missing_key`, `unavailable_citation`, `attempt_failure`, `empty_review_queue`).
- A generated 12-page `public/samples/demo-edition.pdf` ("DEMO EDITION – ILLUSTRATIVE SAMPLE") lets citations open a real page. It is not a newspaper.

## 6. Storage keys

| Key | Store | Content |
| --- | --- | --- |
| `upsc.v1.prefs` | localStorage | `{language:"en"|"hi"}` |
| `upsc.v1.theme` | localStorage | `"light" \| "dark" \| "system"` (added in the design refresh; read by the inline script in `index.html` before first paint) |
| `upsc.v1.drafts` | localStorage | `{[mains_question_id]:{text,saved_at}}` |
| `upsc.v1.filters.<editionId>` | sessionStorage | edition filter query string |
| `upsc.v1.mock.state` | localStorage | mock attempts, bookmarks, reviews, card due dates |
| `upsc.v1.mock.scenarios` | localStorage | active scenario ids |

Uploaded PDF bytes are never persisted. *Reset demo data* clears the two `mock` keys only (language and drafts are kept).

## 7. Assumptions, additions and proposed changes (not part of v1)

Nothing in v1 was changed. Additions the UI tolerates and Codex may adopt or ignore:

1. **`PYQ.translation?: {language, text, options[]} | null`** — optional; rendered in a separate, labelled "Translation… not the official text" block. Without it, only the original is shown.
2. **PYQ `options` must be plain text without letter prefixes**; the UI adds (a)–(d) markers itself. Text is rendered verbatim (`white-space: pre-wrap`), never as HTML.
3. **Citations:** if `source.url` ends in `.pdf` and has no `#`, the UI appends `#page=<page>`. Otherwise the URL is used as given. Only `http(s)` and relative URLs become links; everything else is shown as text.
4. **`source.kind === "illustrative"`** shows an "Illustrative source" chip. Other `kind` values are not interpreted.
5. **Stage names** `queued`, `extracting_text`, `finding_articles`, `mapping_syllabus`, `done` get translated labels; any other `stage` string is shown as-is.
6. **Subject strings** `Economy`, `Environment`, `Polity`, `Geography` have Hindi labels; other subjects are shown as received. `gs_papers` values are shown as received (e.g. `GS3`).
7. **Edition language** (`Edition.language`) is shown as "original language" on headlines. Study language is the UI language and is sent as `study_language`.
8. **Filtering/search is client-side** over the `articles` array returned by `GET /editions/{id}`; ranking = array order. Search matches `title.en` and `title.hi`.
9. **Weak topics** = subjects with ≥1 attempt and accuracy < 60% (UI constant). Titles for `article_ids` are fetched via `GET /articles/{id}` (cached per session).
10. **Saved page** loads `GET /articles/{id}` per bookmarked id (N requests). A bulk endpoint would be better later.
11. `ArticleSummary.source.page` is used as "source page" in the list. `Article.cards[].due_at` is not displayed.
12. A `failed` job with `error.retryable=false` hides the retry button; the user can pick another file.
13. CORS: in `http` mode the browser calls the API cross-origin from `http://localhost:5173`; the backend must allow that origin for GET/POST/PUT/DELETE and `Content-Type`.
14. The poll loop makes its first `GET /jobs/{id}` immediately after the 202, then every 2 s, for up to 5 minutes.

## 8. Test and check results

Run on a clean `npm ci` (Node v20.20.2):

| Command | Result |
| --- | --- |
| `npm ci` | OK; `npm audit`: 0 vulnerabilities |
| `npm run lint` | pass, 0 warnings |
| `npm run typecheck` | pass |
| `npm run test` | **63 passed / 5 files** |
| `npm run build` | pass (`dist/`, ~365 kB JS / ~110 kB gzip) |

Coverage by area: HttpClient with mocked `fetch` (multipart fields, no manual Content-Type, 204/empty bodies, error envelope, 413/422/5xx, network failure, abort); upload hook with fake timers (2 s polling, stop on terminal/unmount/replacement/removal, 5-minute timeout and resume, no double submit, file validation, retry); MockClient (no answers in payloads, idempotent attempts/reviews, persistence, every scenario); PYQ rules (unverified/untraceable excluded, key only with its source, citation links); UI flows (filters and their preservation after visiting an article, language switch and fallback label, bookmark persistence across remount, retry without double scoring, Mains draft save/word count/reload, review reveal-before-rate and completion, progress zero state, demo reset) and one end-to-end journey with a simulated reload.

## 9. Known gaps (be explicit about these)

- **No real-browser verification.** Headless Chromium could not start in the build sandbox (missing system libraries, exit 127), so there are **no screenshots** and 360/768/1440 px layouts, focus rings, Devanagari rendering and overflow were checked by reading the CSS (single-column below ~330 px, `min-width:0`, `overflow-wrap:anywhere`, wrapping nav) and not by eye. Please open the app at those widths once.
- No automated accessibility audit (axe/Lighthouse) was run. Landmarks, labels, `aria-live` regions, focus move to `<main>` on navigation, a skip link and non-colour correctness markers are implemented by hand.
- Hindi uses system fonts (no web fonts, to stay offline); look depends on the OS having a Devanagari font.
- HTTP mode is untested against a real backend. The mock never returns 413/422; those paths are covered only by unit tests.
- Hindi UI strings and fixture translations were written without a native-speaker review.
- No pagination or virtualisation (editions are small in the MVP).
- Mock jobs are in-memory; a reload during an upload loses the job.

## 10. Checklist: switch to HTTP mode

1. Backend serves contract v1 under `/api/v1` with CORS for the frontend origin.
2. `cp .env.example .env`, set `VITE_DATA_MODE=http` and `VITE_API_BASE_URL`; restart `npm run dev`.
3. `POST /editions` accepts multipart `file` + `study_language` and returns **202** `{job_id}`.
4. `GET /jobs/{id}` returns the documented shape; `ready` includes `edition_id`; `failed` includes `error`.
5. All `T` fields use `en` and/or `hi`, with IDs identical across languages; optional lists may be `[]`/`null` (the client normalises missing arrays).
6. PYQs: `verified:true` only with a traceable `source` (id, title, page ≥ 1). Send `official_key` only together with `key_source`. Send original text/options verbatim and no HTML.
7. `GET /articles/{id}/practice` must not contain correct answers; `POST /attempts` returns `correct_index`, `explanation`, `sources` and is idempotent on `attempt_id`. Same for `POST /reviews` on `review_id`.
8. `GET /progress` returns `due_count`; `GET /reviews/due` and `/progress` agree.
9. `PUT/DELETE /bookmarks/{id}` return 204.
10. Error envelope `{error:{code,message,retryable}}` on all failures; use 413 for oversize uploads and 422 for invalid files.
11. Smoke test: upload → poll → open edition → article → practice → review → progress → reload.
12. Hand-test `curl -F file=@x.pdf -F study_language=hi …/editions` and the CORS preflight for PUT/DELETE.
