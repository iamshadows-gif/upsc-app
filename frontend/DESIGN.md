# Design system — UPSC Newspaper Study

A short reference for the redesigned frontend: what the visual language is, how
themes and breakpoints work, and how authentic PYQs are kept visually separate
from AI-generated practice. No backend or API contract changed.

## Principles

1. **Read first.** Article text is set in a serif face at a 68-character measure
   with generous leading; chrome stays quiet so the newspaper text is the hero.
2. **One action per screen.** The upload panel, the study card and the practice
   panel each lead with a single primary button.
3. **Never fake authenticity.** Verified PYQs and AI practice look different at a
   glance *and* say so in words (see "Provenance" below).
4. **Same app on every screen.** Phones get the full feature set: bottom tab bar,
   collapsible filters, stacked reading layout, full-size tap targets.

## Tokens

`src/styles/tokens.css` is the single source of truth. Two palettes:
`:root` (light) and `[data-theme="dark"]`; the dark block re-declares every
colour token and nothing else, so typography and spacing stay shared.

| Group | Examples |
| --- | --- |
| Surfaces | `--bg`, `--surface`, `--surface-2`, `--surface-3` |
| Ink | `--ink`, `--ink-soft`, `--muted` |
| Brand | `--accent`, `--accent-hover`, `--accent-soft`, `--accent-text`, `--gradient-accent` |
| AI | `--ai`, `--ai-soft`, `--ai-line`, `--ai-text`, `--gradient-ai` |
| Status | `--ok`, `--warn`, `--bad` (+ `-soft`, `-line`, `-text`) |
| Type | `--font-serif`, `--font-sans`, `--text-xs … --text-3xl`, `--measure` |
| Space/shape | `--s-1 … --s-9`, `--r-xs … --r-xl`, `--tap: 2.75rem` |

Every text colour is checked against its own surface in **both** themes at
WCAG AA (≥ 4.5:1) by `src/styles/contrast.test.ts`; the lowest pair measures
5.57:1.

## Themes

- **Modes:** light, dark and "match system" (default).
- **Storage:** `localStorage["upsc.v1.theme"] = "light" | "dark" | "system"`.
- **Before paint:** a tiny inline script in `index.html` applies the saved theme
  to `<html data-theme>` and updates `<meta name="theme-color">`, so there is no
  flash of the wrong palette.
- **At runtime:** `ThemeProvider` (`src/state/ThemeProvider.tsx`) owns the state,
  follows `prefers-color-scheme` live when in system mode, and sets
  `color-scheme` so native controls and scrollbars match.
- **Control:** a three-way segmented switch in the header (`ThemeToggle`), icon
  only, with `aria-label`, `title` and `aria-pressed` per mode. It stays visible
  on phones (compact, 30 px targets inside a grouped control).

## Responsive rules

| Width | Layout |
| --- | --- |
| `< 52rem` (832 px) | Single column. Header = brand + theme + language; the **same** `<nav>` element becomes a fixed bottom tab bar (icons + labels, safe-area padding). Secondary asides are hidden or moved above the main content. |
| `52–60rem` | Header nav stays inline but compact (icons hidden). Page content still one column. |
| `≥ 60rem` | Two columns: content + sticky aside (study card, source card, weak topics). Full pill navigation. |

- Breakpoints are declared once in CSS and mirrored in `src/lib/media.ts`
  (`BREAKPOINTS`) for the two behaviours that need JS: the phone filter
  disclosures on the PYQ browser and the edition list.
- There is exactly **one** navigation landmark and **one** link per destination
  at every width — no duplicated mobile/desktop menus (`responsive.test.tsx`).
- Touch targets are ≥ 44 px (`--tap`), long filenames and Hindi headlines wrap
  rather than overflow, and `100vw` is never used.
- `prefers-reduced-motion` disables smooth scrolling and long transitions.

## Provenance: PYQ vs AI

| | Verified PYQ | AI-generated practice |
| --- | --- | --- |
| Colour | green (`--ok`) | violet (`--ai`) |
| Mark | `✓ Verified` seal + green left rule | sparkle + `AI-generated` badge + dashed violet rule |
| Copy | "A real question from a past UPSC paper, shown word for word with its official source." | "Written by AI for practice. It has never appeared in an exam paper." |
| Where | Question bank, article PYQ tab, question detail | Practice screens, AI panel on articles and PYQs |

`Provenance.tsx` exports `VerifiedBadge`, `AiBadge`, `ProvenanceLegend` and
`AiNotice`, so the wording and marks are identical everywhere. The legend is
shown at the top of the question bank and under the article PYQ list. Verified
records keep the original text verbatim, keep a translation in a separately
labelled block, and only show an answer key when a key source is supplied.

## Components

- **Shell:** `Layout` (header, single responsive nav, footer), `ThemeToggle`.
- **Read/study:** `UploadPanel` (dropzone, file chip, 4-step progress, resume),
  `PyqCard`, `McqPractice`, `MainsPractice`, `ReviewSession`, `BookmarkButton`,
  `SourceLink`, `LText` (localised text with visible fallback label).
- **Feedback:** `Loading`/`SkeletonList`, `ErrorState`, `EmptyState`,
  `DoneState` in `StatusViews.tsx`.
- **Icons:** hand-drawn 24 px stroke icons in `icons.tsx`, always `aria-hidden`.

## Style layers

```
src/styles.css          imports only
src/styles/tokens.css   palettes, type, space, shape, motion
src/styles/base.css     reset, typography, utilities, [hidden] guard
src/styles/shell.css    header, nav (desktop + bottom bar), footer
src/styles/components.css buttons, badges, cards, forms, upload, practice, states
src/styles/screens.css  page layouts and per-screen composition, print
```

## Quality gates

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

`npm test` (96 tests) includes:

- all original functional tests, unchanged;
- `theme.test.tsx` — system/light/dark behaviour and persistence;
- `responsive.test.tsx` — phone vs desktop behaviour at 375 px and 1440 px;
- `provenance.test.tsx` — verified and AI content never cross-label;
- `a11y.test.tsx` — one `h1`, one nav landmark, unique ids and named controls on
  every route at both widths;
- `design.test.ts` / `contrast.test.ts` — token parity, breakpoints, bottom-bar
  CSS, reduced motion, WCAG AA in both themes.
