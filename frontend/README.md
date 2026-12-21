# UPSC Newspaper Study — student web app (MVP 0.1)

React + TypeScript (strict) + Vite + React Router + Vitest.

## Local real-newspaper mode

The local `.env` selects the Python backend at `http://127.0.0.1:8000/api/v1`. Start the backend from `C:\projects\upsc-ai\upsc-platform` with `.\.venv\Scripts\python -m uvicorn upsc_platform.main:app --reload`, then start this frontend with `npm run dev`. Open the Vite URL, upload a PDF and open an extracted candidate. Previous completed uploads are also listed.

Candidates are unverified extracts and may have mixed text or contain ads. This mode does not yet include notes, PYQs, practice, saved progress or revision. To use the original standalone demo, set `VITE_DATA_MODE=mock` in `.env` and restart Vite. HTTP mode never silently falls back to demo content.

## Run it

```bash
cd frontend
npm ci
npm run dev          # http://localhost:5173
```

Node **>= 20.19** (tested with 20.20.2) and npm 10.

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server (mock mode unless `.env` says otherwise) |
| `npm run lint` | ESLint (TypeScript + react-hooks rules) |
| `npm run typecheck` | `tsc --noEmit`, strict |
| `npm run test` | Vitest, runs once (`vitest run`) |
| `npm run build` | typecheck + production build into `dist/` |
| `npm run preview` | serve `dist/` |

The built app uses a `HashRouter` and a relative base, so `dist/` can be served from any static host or sub-path.

## Design, themes and responsive layout

The UI is a single design system built on CSS custom properties in
`src/styles/tokens.css` (light and dark palettes). It ships **light, dark and
follow-system** themes, remembers the choice in `localStorage["upsc.v1.theme"]`
and applies it before the first paint. There is a three-way switch in the header
on every screen.

The visual language is minimal and mostly flat: solid surfaces, hairline
borders, two self-hosted variable fonts (Inter for UI, Fraunces for display and
reading) and a 12-column **bento grid** on the dashboard, with one dark highlight
tile. Reading, practice and PYQ screens drop the grid and use a single clean
column. Glass (translucent + blurred) is used only for the sticky header and the
phone tab bar.

Filters are a single slim toolbar rather than a stack of large fields; on phones
it collapses to one `Filters` button with an active-filter count. Layout is
mobile-first with two breakpoints: below `52rem` the header navigation becomes a
fixed bottom tab bar and secondary panels collapse behind a toggle; from `60rem`
pages use the bento grid, a two-column story grid and a content column plus a
sticky aside. Every feature — upload, extract review, PYQ browser, AI practice,
revision, progress — is available at both sizes.

Verified PYQs and AI-generated practice always look different and say what they
are: green seal + "✓ Verified" for authentic past questions, violet sparkle +
"AI-generated" for practice, with an explainer legend on the question bank.

See [`DESIGN.md`](./DESIGN.md) for tokens, breakpoints, provenance rules and the
accessibility checks (WCAG AA verified for both themes).

## Modes

Copy `.env.example` to `.env` to change them.

```
VITE_DATA_MODE=mock                              # default
VITE_DATA_MODE=http
VITE_API_BASE_URL=http://127.0.0.1:8000/api/v1   # used only in http mode
```

The app never falls back from HTTP to fixtures. A failed call shows a translated error with a retry.

## Demo walkthrough (mock mode)

1. **Today** → *Open sample edition* (or try the upload box; the PDF is never read or uploaded in mock mode).
2. Filter the ranked headlines (search works across English and Hindi titles), then open **How the repo rate affects borrowing**.
3. Read the article, **Save** it, and open the first citation: it opens the bundled sample PDF at the cited page.
4. Open **Practice (generated)**: answer five MCQs, then write and save a Mains draft and reveal the discussion points.
5. Open **Past questions**: by default you see *No verified PYQ found* (the fixtures contain no real exam questions). Switch on the `pyq_preview` scenario on the **Demo** page to see the verified layout with clearly synthetic records.
6. **Revision**: show the answer, then rate; the next review date appears. Check **Progress**. Reload: attempts, saved articles, review state and drafts remain.
7. Switch **English / हिन्दी** at any time; article IDs, attempts and drafts are kept.

Use the **Demo** page (nav link or banner) to switch scenarios and **Reset demo data**.

## Mock scenarios

Toggled on `/#/demo`, stored in `localStorage` (`upsc.v1.mock.scenarios`).

| Scenario | Effect |
| --- | --- |
| `upload_failure` | Upload job fails at the extraction stage (retryable) until switched off |
| `slow_job` | Job needs ~20 polls (~40 s) instead of ~4 |
| `stuck_job` | Job never finishes → five-minute timeout and *Resume checking* |
| `empty_edition` | Editions have zero articles |
| `missing_translation` | Hindi text removed everywhere → Hindi mode falls back to English with a visible label |
| `no_pyq` | No PYQ records |
| `pyq_preview` | Adds two clearly synthetic *verified* PYQs (with keys) to preview the layout |
| `missing_key` | Same synthetic PYQs without official key / key source |
| `unavailable_citation` | All source URLs become `null` |
| `attempt_failure` | First `POST /attempts` per `attempt_id` returns a retryable 503; retry with the same id succeeds and is scored once |
| `empty_review_queue` | No cards due; `due_count` 0 |

## Layout

```
src/api         StudyClient interface, HttpClient (fetch + AbortController), error type, client factory
src/mocks       MockClient, fixtures, answer key (mock-only), scenarios, synthetic PYQs
src/pages       Today, Edition, Article, PYQs, Practice, Cards, Revision, Progress, Saved, Demo
src/components  Layout, theme toggle, upload panel, MCQ/Mains/review flows, citations, PYQ card,
                provenance badges, icons, status views
src/i18n        en / hi dictionaries (Hindi is type-checked against English keys), provider, text fallback
src/state       providers (study, theme), storage keys, async + upload polling hooks
src/styles      tokens, base, shell, components, screens (imported by src/styles.css)
src/lib         formatting, PYQ/citation helpers, media-query hook, language labels
src/types       API contract v1 types
scripts         make-sample-pdf.mjs (regenerates public/samples/demo-edition.pdf)
```

`npm test` covers the original functional suite plus theme switching, phone vs
desktop behaviour at 375 px and 1440 px, provenance labelling, per-route
accessibility structure and CSS/token audits (WCAG AA contrast in both themes).

Components never call `fetch` or import fixtures; they use the `StudyClient` from context.

See `HANDOFF.md` for the integration contract, storage keys, test results, known gaps and the HTTP switch-over checklist.
