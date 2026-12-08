# Files Copied from Muse

Copied 2026-12-08 from Muse `main` at `b9dce17` (working tree for the two docs), originally verbatim.

**Update (milestone 0 scaffold):** the project now builds on SvelteKit 3. `$lib` imports became `#lib` subpath imports
with explicit `.ts` extensions, and every broken import in the table below is fixed: `schemas/index.ts` added,
`LibraryBook` removed, XLSX removed from the pipeline and validator, achievements removed from `statsCalculator`, and
`FileUpload` now takes `processing`/`onFileSelect`/`onError` props in place of the old store. `ReadingStats` is
still the stats type until milestone 2.

- `src/` holds code meant to be used close to as is.
- `reference/` holds material to mine for parts. It's outside `src/`, so it will never be compiled; delete it once
  the layouts and the export guide exist.

## Where each file came from

`muse/` = the active Muse app; `dormant/` = `muse/dormant/wrapped/src/`, the former Wrapped feature.

| Here | Source | Notes |
|---|---|---|
| `src/lib/schemas/book.schema.ts` | `muse/src/lib/schemas/` | Drop `BookStatusSchema` (tracker-only). |
| `src/lib/schemas/stats.schema.ts` | `dormant/lib/schemas/` | Base for the Libby-shaped `WrapStats` (see the plan). |
| `src/lib/utils/parsers/timelineParser.ts` | `muse/src/lib/utils/parsers/` | |
| `src/lib/utils/parsers/tagParser.ts` | `muse/src/lib/utils/parsers/` | |
| `src/lib/utils/parsers/csvParser.ts` | `muse/src/lib/utils/parsers/` | |
| `src/lib/utils/parsers/smartColumnDetector.ts` | `muse/src/lib/utils/parsers/` | |
| `src/lib/utils/processors/dataMerger.ts` | `muse/src/lib/utils/processors/` | |
| `src/lib/utils/processors/completionAnalyzer.ts` | `muse/src/lib/utils/processors/` | |
| `src/lib/utils/processors/dataPipeline.ts` | `muse/src/lib/utils/processors/` | Keep `filterBooksByYear`, `getAvailableYears`; drop the XLSX path. |
| `src/lib/utils/processors/statsCalculator.ts` | `dormant/lib/utils/processors/` | Becomes `calculateWrap`. |
| `src/lib/utils/validators/dataValidator.ts`, `index.ts` | `muse/src/lib/utils/validators/` | |
| `src/lib/utils/dataQuality.ts` | `muse/src/lib/utils/` | Optional: "couldn't tell if finished" messaging. |
| `src/lib/utils/export/imageExporter.ts` | `dormant/lib/utils/export/` | PNG export. |
| `src/lib/components/charts/*.svelte` (6) | `dormant/lib/components/charts/` | Barrel `index.ts` left out on purpose. |
| `src/lib/components/export/ShareCard.svelte` | `dormant/lib/components/export/` | |
| `src/lib/components/upload/FileUpload.svelte` | `muse/src/lib/components/upload/` | No Tailwind utility classes found. |
| `src/app.css` | `muse/src/app.css` | Token source. Starts with `@import 'tailwindcss'` and a Tailwind `@theme` block: convert to plain `:root` custom properties. |
| `reference/slides/*.svelte` (9) | `dormant/lib/components/slides/` | Visual patterns for the five layouts. |
| `reference/how-to/timeline.svelte`, `tags.svelte` | `muse/src/routes/how-to/{timeline,tags}/+page.svelte` | Rewrite as one short export guide. |
| `reference/stores/period.ts` | `dormant/lib/stores/` | Year helpers only. |
| `reference/stores/upload.ts` | `muse/src/lib/stores/` | Old upload store; `FileUpload` imports it. Replace with `wrap.store.ts`. |
| `docs/standalone-wrap-plan.md` | `muse/docs/` | The plan. |
| `docs/wrapped-restoration-audit.md` | `muse/docs/` | Per-file findings for the dormant code (written for restoring it *inside* Muse; the style and token findings still apply). |

## Left behind on purpose

`xlsxParser.ts` (abandoned `xlsx@0.18.5` with known advisories), `conflictDetector`, `duplicateDetector`,
`tagSuggestions`, `dataEnricher` (network calls), the library/auth/database code, achievements, slideshow navigation,
swipe gestures, PDF export, and share-link routes.

## Known broken links (fix in milestones 0–1)

| Import | Used by | Fix |
|---|---|---|
| `$lib/schemas` (no `index.ts`) | 10 files: parsers, processors, validator, `dataQuality`, `ShareCard` | Add `src/lib/schemas/index.ts` exporting `book.schema` and the new `WrapStats`. |
| `$lib/stores/library` | `completionAnalyzer.ts`, `dataQuality.ts` | Type-only (`LibraryBook`); remove or replace with `Book`. |
| `$lib/stores/upload` | `FileUpload.svelte` | Point at the new `wrap.store.ts`. |
| `$lib/utils/parsers/xlsxParser` | `dataPipeline.ts` | Remove the XLSX branch. |
| `$lib/achievements` | `statsCalculator.ts` | Remove; achievements are v2. |
| `ReadingStats` type | `ShareCard.svelte`, `statsCalculator.ts` | Rename to `WrapStats` with the schema rework. |

npm packages needed: `zod`, `papaparse` (+ `@types/papaparse`), `html2canvas`.

## Style cleanup

Hardcoded hex colors remain in `TrendLine.svelte`, `ShareCard.svelte`, `FileUpload.svelte`, `dataQuality.ts` and
`imageExporter.ts`; move them to tokens in `src/app.css`.
