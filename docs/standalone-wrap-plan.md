# Plan: Standalone Year-End Wrap Tool

> **Planning record.** Written before the build and updated as milestones landed. Some files listed under
> "What to bring over" were later deleted as unused (the tags parser, data merger, completion analyzer,
> column detector and data-quality module), as were `reference/` and the Muse audit docs; git history has them.

Draft, 2026-12-08. A small local app: clone the repo, `npm install && npm run dev`, drop in a Libby export, get
shareable "wrap" images of your year. Built from parts of Muse, without Muse's auth, database or library tracker.

## Goal and scope

**In scope (v1)**
- Import a Libby **timeline export** (CSV), optionally plus a **tags export**, or a generic CSV.
- Pick a year; compute stats in the browser.
- Render a handful of fixed-size layouts (story 1080×1920, square 1080×1080).
- Download each layout as a PNG.

**Out of scope (v1)**
- Accounts, server, database, share links: files never leave the user's machine.
- Editing books, statuses, ratings (that's Muse).
- Network metadata lookups (Open Library enrichment). Maybe later as an explicit opt-in.
- Slideshow navigation, achievements, period comparisons. Candidates for v2.

**Privacy story**: everything runs in the browser at `localhost`. No upload, no analytics. Say so in the README and on
the import screen.

## Decisions to make first

| # | Decision | Recommendation |
|---|---|---|
| 1 | **Name** | **Decided: Audy.** Describe it as "works with Libby exports"; consider a README line saying it is unofficial and not affiliated with OverDrive. |
| 2 | **New repo or Muse branch** | **Decided: new repo**, `github.com/chigibbeum/libby-wrapped` (to be renamed on GitHub to match), files copied fresh (no Muse history). See `copied-from-muse.md`. |
| 3 | **XLSX support.** Muse uses `xlsx@0.18.5` from npm: the abandoned registry build, with known advisories (CVE-2023-30533, CVE-2024-22363). | Drop XLSX for v1. Libby exports are CSV. If needed later, use SheetJS's maintained distribution or another parser. |
| 4 | **Layouts: static cards or slideshow** | Static cards first (simpler, and they're what people actually share). The dormant slideshow can come in v2. |
| 5 | **License** (public repo) | MIT, unless you want otherwise. |
| 6 | **Hosting later?** | Started on `adapter-static`; switched to `adapter-node` so a local route can look up Audible metadata, which browsers can't reach. Plain static hosting is no longer an option. |

## Stack

- SvelteKit 3 + Svelte 5 (runes), TypeScript 6, `adapter-node`. Pages are prerendered browser-only shells
  (`ssr = false`); `/api/audiobook-metadata` is the one server route.
- Imports use the `#lib` subpath alias with explicit `.ts` extensions
- Bespoke CSS with tokens in `src/app.css` (no Tailwind), the same token approach as Muse
- `zod`, `papaparse`; PNG export via `html2canvas` (what the dormant code used) or a lighter DOM-to-image library,
  chosen in milestone 4
- Tests: `node --test` on Node's built-in TypeScript type stripping (no `tsx`)
- Node 24+ documented in the README and `engines`

## Data flow

```
Timeline CSV ─┐
Tags CSV ─────┼─► parsers ─► mergeBooks ─► analyzeCompletion ─► filter by year ─► calculateWrap ─► layouts ─► PNG
Generic CSV ──┘                                                                    (WrapStats)
```

State: one Smart Store (`wrap.store.ts`) holding `{ books, year, availableYears, stats, error }`, with `stats` derived
from `books` and `year`. Nothing persists between visits in v1 (optional `sessionStorage` later).

## What to bring over from Muse

All parser and processor imports from `$lib/stores/library` are **type-only** (`LibraryBook`), so they cut cleanly.

| Muse file | Lines | Take? | Changes |
|---|---|---|---|
| `src/lib/schemas/book.schema.ts` | ~180 | **Yes** | Drop `BookStatusSchema` (tracker-only). Keep `Book`, formats, completion enums, `LibbyExport`. |
| `src/lib/utils/parsers/timelineParser.ts` | | **Yes** | Core input. Includes `estimateReadingCompletion`. |
| `src/lib/utils/parsers/tagParser.ts` | | **Yes** | Only source of "finished" signals (`inferStatusFromTags`). |
| `src/lib/utils/parsers/csvParser.ts` | | **Yes** | Generic CSV fallback. |
| `src/lib/utils/parsers/smartColumnDetector.ts` | | **Yes** | No dependencies; maps unknown CSV columns. |
| `src/lib/utils/parsers/xlsxParser.ts` | | **No** (v1) | See decision 3. |
| `src/lib/utils/processors/dataMerger.ts` | 428 | **Yes** | Merges timeline and tags rows into `MergedBook`. |
| `src/lib/utils/processors/completionAnalyzer.ts` | 563 | **Yes** | Remove the `LibraryBook` type import. |
| `src/lib/utils/processors/dataPipeline.ts` | 259 | **Partly** | Keep `filterBooksByYear`, `getAvailableYears`; drop the XLSX path. |
| `src/lib/utils/validators/dataValidator.ts` | 259 | **Yes** | Depends only on schemas and zod. |
| `src/lib/utils/dataQuality.ts` | 406 | **Maybe** | Useful for "we couldn't tell if these were finished" messaging; remove the `LibraryBook` import. |
| `conflictDetector`, `duplicateDetector`, `tagSuggestions`, `dataEnricher` | | **No** | Library-management features; the enricher makes network calls. |
| `src/routes/how-to/timeline`, `tags` | ~1000 | **Adapt** | Export guides; rewrite as one short "how to get your export" page. |
| `src/lib/components/upload/FileUpload.svelte` | | **Check** | Possibly reusable; review for Tailwind before copying. |

From `dormant/wrapped/src/` (see `docs/wrapped-restoration-audit.md` for the per-file findings):

| Dormant file | Take? | Changes |
|---|---|---|
| `lib/schemas/stats.schema.ts` | **Yes, as the base** | Becomes `WrapStats` (below). Fits Libby data, unlike Muse's tracker-based `wrap.schema.ts`. |
| `lib/utils/processors/statsCalculator.ts` | **Yes** | Rename to `calculateWrap`; match the new schema; use completion analysis rather than raw borrow counts. |
| `lib/components/charts/*` | **Removed** (milestone 4) | Copied, then deleted unused: the month slides draw their own bars. |
| `lib/components/slides/*` | **Mine for parts** | Visual patterns for the layouts; not the slideshow wrapper. |
| `lib/components/export/ShareCard.svelte`, `lib/utils/export/imageExporter.ts` | **Exporter only** | `imageExporter` makes the PNGs; `ShareCard` was replaced by the slides in milestone 4. |
| `lib/stores/period.ts` | **Partly** | Year helpers only. |
| Achievements, navigation, swipe, PDF, share-link routes | **No** (v1) | v2 at the earliest. |

From the committed `src/lib/schemas/wrap.schema.ts` (Muse `b9dce17`), reuse these patterns only: `WrapBookSchema`
(highlight instead of full records), fixed-length month/weekday arrays, `RankedNameSchema`.

## `WrapStats` for Libby data

Defined in `src/lib/schemas/wrap.schema.ts` and computed by `calculateWrap(books, year, { metadataFor })` in
`src/lib/utils/processors/wrapCalculator.ts`. It replaced the dormant `ReadingStats` and its achievements.

- **Totals**: distinct books, loans (re-borrows included), total known runtime.
- **Top 5 authors, genres, narrators**: each counts distinct books, with up to 4 covers for slide art. Genres are
  Audible's top-level categories, and a book counts once per category. Generic credits ("Full Cast",
  "Various") are not narrators.
- **Longest and shortest book**: `WrapBook` highlights (title, author, cover, cover color, runtime, narrators), from
  books with a known length only, and never the same book.
- **Months**: 12 fixed entries of distinct books borrowed; the busiest month, and the quietest month among months
  with at least one book (`emptyMonthCount` covers the rest).
- **Coverage**: how many books have a runtime, narrators and genres, so slides don't overclaim.
- Ties break deterministically (count, then A–Z; earlier borrow; earlier month). Months use local time.

Length, narrators and genres come from Audible through the local lookup route; without it, those slides are empty.

## Slides (v1)

Each slide is a component taking `WrapStats` and rendering at a fixed pixel size, scaled to fit on screen.

1. **Top 5 authors**
2. **Top 5 genres**
3. **Top 5 narrators**
4. **Longest and shortest book**: two highlights with covers
5. **Busiest and quietest month**: a 12-bar chart with both called out

Requirements: each slide has a text alternative (stats as a list) for screen readers; colors from tokens and
checked for AA contrast; no motion unless `prefers-reduced-motion: no-preference`.

## Milestones

| # | Milestone | Done when |
|---|---|---|
| 0 | **Scaffold**: new repo, SvelteKit + static adapter, tokens, README, LICENSE, test runner | `npm install && npm run dev` shows an empty app; `npm test` and `npm run check` pass |
| 1 | **Import**: bring over schemas, parsers, merger, completion analyzer, validator | Unit tests parse a **synthetic** timeline and tags fixture (never a real export) into the expected `Book[]` |
| 2 | **Stats** (done): `WrapStats` schema and `calculateWrap` | Tests cover an empty year, a single book, re-borrows, and missing durations |
| 3 | **Import UI** (built; real-export check pending): drop zone, year picker, opt-in Audible lookup with progress, error and empty states, short export guide | A real export loads end to end in the browser |
| 4 | **Slides and export** (built): six slides (busiest and quietest month are separate) plus PNG download, story or square | Each slide downloads at the right size; keyboard-only and screen reader pass |
| 5 | **Release**: README with screenshots, privacy note, `v1.0.0` tag | A fresh clone works following only the README |

Milestones 1–2 are mostly copying and testing; 4 is the largest.

## Effect on Muse

Muse stays paused as is. `b9dce17` (the tracker's `WrapStats`) is correct for the tracker and needs no revert. The
uncommitted `package-lock.json` change (removes 127 packages, including layerchart) is unrelated and still needs a
decision.
