# Design system — UPSC Newspaper Study

A short reference for the redesigned frontend: what the visual language is, how
themes and breakpoints work, and how authentic PYQs are kept visually separate
from AI-generated practice. No backend or API contract changed.

## Principles

1. **Bento on dashboards, plain column for reading.** Home and progress use a
   12-column bento grid; the article, practice and PYQ screens drop the grid and
   use one flat column with clear typographic hierarchy.
2. **Read first.** Article text is set in a serif face at a 65-character measure
   with generous leading, separated by hairlines and small section numerals —
   no cards around paragraphs, no tinted washes.
3. **Solid surfaces, one highlight.** Cards are flat white (or near-black) with
   hairline borders and almost no shadow. A single dark "ink" tile per dashboard
   carries the highlight and the primary action.
4. **Glass is for navigation only.** The sticky header and the phone tab bar use
   a translucent blurred backdrop; nothing else does.
5. **Never fake authenticity.** Verified PYQs and AI practice look different at a
   glance *and* say so in words (see "Provenance" below).
6. **Same app on every screen.** Phones get the full feature set: bottom tab bar,
   collapsible filter toolbar, stacked bento, full-size tap targets.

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
| Type | `--font-serif`, `--font-sans`, `--text-xs … --text-3xl`, `--text-numeral`, `--tracking-display/tight/caps`, `--measure` |
| Tiles | `--tile-ink-bg`, `--tile-ink-fg`, `--tile-ink-muted`, `--tile-ink-line` |
| Space/shape | `--s-1 … --s-9`, `--r-xs … --r-xl`, `--tap: 2.75rem` |

Every text colour is checked against its own surface in **both** themes at
WCAG AA (≥ 4.5:1) by `src/styles/contrast.test.ts`; the lowest pair measures
5.57:1.

## Typefaces

Two **self-hosted** variable fonts (latin subset, `woff2-variations`,
`font-display: swap`, declared in `src/styles/fonts.css`, files in
`src/assets/fonts/`). No CDN request at runtime.

- **Inter Variable** — UI, labels, buttons, numerals.
- **Fraunces Variable** — page titles, section headings, article body, big
  dashboard numbers. Tight tracking (`-0.035em` on `h1`) keeps it editorial
  rather than decorative.
- Devanagari falls through to the platform font (Noto Sans/Serif Devanagari,
  Nirmala UI, Mangal) via the fallback stacks, so Hindi is never shown in a
  latin-only face.

## Layout: bento dashboard

`TodayPage` is a `.bento` grid: `12` columns of `minmax(0, 1fr)` with `1rem`
gutters above 60rem, a single column below. Tiles get explicit spans
(`.bento__span-4/5/7`), are `align-self: start` so uneven heights read as
rhythm, and only one tile uses `.tile--ink` for contrast.

Row plan on desktop: edition/ink (7) + upload (5) · reviews due (4) + saved (4)
+ practice (4) · editions list (7) + study links (5).

Primitives live in `components.css`: `.tile`, `.tile__label`, `.tile__value`,
`.tile__hint`, `.tile__row`, `.tile__list`, `.tile__foot`, `.tile--quiet`,
`.tile--ink`. The upload panel takes a `className` so the same component is a
card on the real-mode home and a tile on the dashboard.

The **edition list** is the magazine counterpoint: `.story-grid` with the first
match as a full-width `.story--lead` and the rest in two columns, each story
numbered `01, 02…` with tags, a dek (the relevance reason) and a byline line.

## Filter toolbars

Filters are **one slim row**, not a tall stack of full-width fields
(`.filters`, `.filters__search`, `.filters__field`, `.filters__select`,
`.filters__check`, `.filters__clear`). Selects are `2.6rem` tall with micro
caps labels and a transparent surface tint; on phones the row collapses to a
full-width `Filters` button (with an active-filter count) that reveals the same
controls below, and controls grow back to `--tap` height.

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
| `< 52rem` (832 px) | Single bento column. Header = brand + theme + language; the **same** `<nav>` element becomes a fixed bottom tab bar (icons + labels, safe-area padding). Filters collapse behind one button; secondary asides are hidden or moved above the content. |
| `52–60rem` | Header nav stays inline but compact (icons hidden). Page content still one column. |
| `≥ 60rem` | 12-column bento, two-column story grid and content + sticky aside (study card, source card, weak topics). Full pill navigation. |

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
src/styles/fonts.css    two self-hosted variable fonts (latin subset)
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

`npm test` (101 tests) includes:

- all original functional tests, unchanged;
- `theme.test.tsx` — system/light/dark behaviour and persistence;
- `responsive.test.tsx` — phone vs desktop behaviour at 375 px and 1440 px;
- `provenance.test.tsx` — verified and AI content never cross-label;
- `a11y.test.tsx` — one `h1`, one nav landmark, unique ids and named controls on
  every route at both widths;
- `design.test.ts` / `contrast.test.ts` — token parity, breakpoints, bottom-bar
  CSS, reduced motion, WCAG AA in both themes, plus the design-language guards:
  bento column spans, glass only in `shell.css`, flat reading surfaces, compact
  filter toolbar, self-hosted fonts.

## Known limitation

There is no browser engine in the build sandbox, so layout is verified with CSS
and structural tests plus the live dev server rather than screenshots. A quick
pass on a real phone (iOS Safari especially, for the safe-area tab bar) is still
worth doing before shipping.
