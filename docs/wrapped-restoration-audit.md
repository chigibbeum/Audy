# Wrapped Restoration Audit

Audit of `dormant/wrapped/src/` (52 files) against the current `src/` architecture, as of 2026-12-08.
The code was moved out of the build in `2dad482` ("feat: refocus Muse as audiobook tracker", 2026-07-11).

## Verdict

The UI layer is in good shape. Components use Svelte 5 runes and scoped `<style>` blocks, with no Tailwind
utility classes. Stores already follow the Smart Store pattern. Most of the work is in the **data layer**:
the stats engine reads Libby-era loan fields (`checkoutDate`, `returnDate`, `pages`), not the library's
listening data (`userEdits.status`, `statusHistory`, `rating`), and nothing feeds the stats store anymore.

| Problem | Files affected | Effort |
|---|---|---|
| Stats engine built on loan dates rather than listening data | `statsCalculator.ts`, `periodFilter.ts`, `achievements/*` | **Large**: rework |
| Nothing feeds `statsStore` (the old upload flow called it) | `stores/stats.ts`, `routes/wrapped` | Medium |
| `ReadingStats` and the other stats types aren't exported from `$lib/schemas` | 17 files | Small |
| `share_links` table missing from `schema.ts` | 3 share routes | Small, but see the drift note |
| `/share/[token]` would be blocked by auth in `hooks.server.ts` | share route | Small |
| `html2canvas` not installed; `jspdf` never was | `imageExporter.ts`, `pdfExporter.ts` | Small |
| Hardcoded hex colors | 10 files | Small |
| Undefined tokens `--color-success-*` and `--color-warning-*` | `TrendLine`, `ComparisonSlide` | Small |
| Barrel `index.ts` files in component folders (against CLAUDE.md) | 6 files, plus their importers | Small |
| Legacy `on:keydown` | `ShareModal.svelte:163` | Trivial |

## Cross-cutting findings

### 1. The stats engine measures the wrong thing
`statsCalculator.ts` (308 lines) and `periodFilter.ts` use `checkoutDate` (17 uses) and `returnDate` as the
activity date. They count `pages` as a reading metric and never read:
- `userEdits.status` / `statusHistory[].changedAt`: when a book was actually finished
- `userEdits.rating`: top-rated books, average rating
- `userEdits.tags`, `narrators`, `listenCount` / `relistenCount`
- `deletedAt`: books in the trash would be counted

`src/lib/utils/listeningStats.ts` (`calculateListeningStatsSummary`, which already computes monthly, yearly and
all-time figures) and the live `recap/` components already work from `LibraryBook`. **Recommendation:** don't
restore `statsCalculator.ts` as is. Rebuild the `ReadingStats` shape on top of `listeningStats.ts` and use
`statusHistory` dates to place each book in the year.

### 2. No data source
`statsStore.set` is never called in either `src/` or `dormant/`. The old `/wrapped` page gates on
`hasData` from the upload store, which is only true right after an upload in the same session. The source
of truth is now `$libraryBooks`. Make the current stats a module-level `derived(libraryBooks, selectedPeriod)`
rather than a store that something has to `set`.

### 3. Share links: schema drift
`shareLinks` was defined in `schema.ts` between `eb96307` and `2dad482`. **`drizzle/0000_init.sql:56` still
creates `share_links`**, so a database migrated from that file probably still has the table. The current
`schema.ts` doesn't define it, so the next `npm run db:generate` would likely emit `DROP TABLE "share_links"`.
Restoring Wrapped resolves this. The old definition (from `git show 2dad482^:src/lib/server/db/schema.ts`):

```ts
export const shareLinks = pgTable('share_links', {
	token: text('token').primaryKey(),
	uid: text('uid').notNull(),
	year: integer('year'),
	stats: jsonb('stats').notNull(),
	ttlHours: integer('ttl_hours').notNull(),
	expiresAtMs: bigint('expires_at_ms', { mode: 'number' }).notNull(),
	createdAtMs: bigint('created_at_ms', { mode: 'number' }).notNull(),
	createdAt: timestamp('created_at').notNull().defaultNow()
});
```

Consider renaming `uid` to `userId` with a foreign key to Better Auth's `user.id` (cascade on delete, which supports
the "Easy deletion" principle) before re-adding it.

### 4. Auth gating
`src/hooks.server.ts:5` has `PUBLIC_PATHS = ['/', '/auth', '/library', '/search', '/profile']`. A public
`/share/[token]` page needs a `startsWith('/share/')` exception, or recipients get redirected to sign-in.

Separately, that list contradicts CLAUDE.md ("only `/auth` and `/api/auth/*` are public"). Worth checking
whether `/`, `/library`, `/search` and `/profile` are public on purpose.

### 5. Privacy
`ShareModal` calls `trackEvent` from `$lib/utils/analytics`. Check that it respects consent ("No tracking"
principle). A share snapshot also sends derived stats to Neon, which the privacy page should mention.

## Per-file list

Legend: **Restore** = works after the cross-cutting fixes · **Fix** = file-specific edits · **Rework** = rewrite
the logic · **Drop** = don't bring back.

### Data and logic

| File | Verdict | Needs |
|---|---|---|
| `lib/schemas/stats.schema.ts` | Fix | Add exports to `src/lib/schemas/index.ts` (it has its own `SafeParseResult`, as `book.schema.ts` does, so export it by name rather than `export *`). Reshape `SummaryStats`/`ContentStats` for audiobooks: drop pages, add hours listened, ratings and narrators. |
| `lib/types/stats.ts` | Drop | Duplicates schema types; CLAUDE.md says to infer from Zod. |
| `lib/utils/processors/statsCalculator.ts` | **Rework** | See finding 1. Take `LibraryBook[]`, skip deleted books, date books by `statusHistory`. |
| `lib/utils/periodFilter.ts` | Rework | Same date-source change; imports (`LibraryBook`, `Period`) resolve. |
| `lib/stores/stats.ts` | Fix | Import from `$lib/schemas`, not `$lib/types`; derive from the library store (finding 2). |
| `lib/stores/period.ts` | Restore | Smart Store, no external deps. Check who populates `availableYears`; derive it from the library. |
| `lib/stores/navigation.ts` | Fix | `SLIDES` must match whichever slides come back. |
| `lib/achievements/definitions.ts` (405 lines) | Rework | Thresholds key off `ReadingStats` fields that will change; rewrite for listening milestones. |
| `lib/achievements/engine.ts` | Fix | Follows the schema changes. |
| `lib/achievements/index.ts` | Drop | Barrel; import `engine` directly. |
| `lib/utils/sharing/shareSnapshot.ts` | Restore | Once `ReadingStats` is exported. |
| `lib/utils/gestures/swipe.ts` | Restore | Self-contained. |
| `lib/mock-data.ts` (550 lines) | Drop | Imports `ReadingStats` from `$lib/types` (not exported); regenerate fixtures from the new schema. |

### Export

| File | Verdict | Needs |
|---|---|---|
| `lib/utils/export/imageExporter.ts` | Fix | `npm i html2canvas` (was `^1.4.1`); `#ffffff` default to a token. |
| `lib/utils/export/pdfExporter.ts` | Decide | `jspdf` was never a dependency (`@ts-expect-error` dynamic import). Install it or drop PDF export; image sharing is the core Wrapped feature. |
| `lib/utils/export/libraryExporter.ts` | Out of scope | Not Wrapped: it's a library CSV export. Imports resolve (`applyFiltersAndSort`, `FilterOptions`). Restore separately if wanted. |
| `lib/utils/export/index.ts` | Drop | Barrel. |

### Components

| File | Verdict | Needs |
|---|---|---|
| `charts/BarChart`, `ComparisonChart`, `Heatmap`, `PieChart`, `Timeline` | Restore | Clean. Check overlap with `recap/MonthlyFinishedBars` and `recap/ListeningCalendar` (Heatmap ≈ calendar). |
| `charts/TrendLine` | Fix | Define `--color-success-*` and `--color-warning-*` in `app.css` and remove the hex fallbacks. |
| `achievements/Badge` | Fix | Rarity gradient hex values (`:45-46`, `:204-205`) → tokens. |
| `navigation/SlideNavigation`, `ProgressIndicator` | Restore | Clean. |
| `period/PeriodSelector`, `MonthPicker`, `YearPicker`, `ComparisonSelector` | Restore | Clean. |
| `period/CustomRangePicker` | Fix | `#ef4444` error color → token. |
| `slides/WelcomeSlide`, `SummarySlide`, `TopAuthorsSlide`, `ReadingPatternsSlide`, `YearOverviewSlide` | Fix | Markup is fine; update copy and fields from "reading/pages" to "listening/hours" once the schema changes. |
| `slides/FormatDeepDiveSlide` | Rework or drop | Compares ebook/audiobook/magazine formats, which matters less in an audiobook library. Could become a narrators or genres slide. |
| `slides/CompletionInsightsSlide` | Rework | Should use `userEdits.status` (finished / DNF) and not inferred loan completion. |
| `slides/ComparisonSlide` | Fix | Success/warning tokens (`:320`, `:324`). |
| `slides/AchievementsSlide` | Fix | Hex at `:62`, `:273`; follows the achievements rework. |
| `export/ShareCard` | Fix | Gradient hex (`:144`) → tokens. |
| `export/ShareModal` | Fix | `on:keydown` → `onkeydown` (`:163`); 5 hex values (error red, X/Facebook brand colors) → tokens; verify `trackEvent` consent. |
| `*/index.ts` (achievements, charts, export, navigation, period, slides) | Drop | Barrels are against CLAUDE.md; switch importers to direct `.svelte` imports. |

### Routes

| File | Verdict | Needs |
|---|---|---|
| `routes/wrapped/+page.svelte` | Fix | Replace `hasData`/`hasStats` gating with library-derived stats; remove the client-side auth redirect (`hooks.server.ts` handles it); 4 hex values → tokens; direct imports instead of barrels. Add a nav entry; nothing links to it today. |
| `routes/api/share-links/+server.ts` | Fix | Restore the `shareLinks` table; use `locals.user` instead of calling `auth.api.getSession` again. `SHARE_LINK_TTL_HOURS` env var (optional, default 72) → document in `docs/database-setup.md`. |
| `routes/api/share-links/[token]/+server.ts` | Fix | Table only. |
| `routes/share/[token]/+page.server.ts` | Fix | Table, plus a public-path exception in hooks. |
| `routes/share/[token]/+page.svelte` | Restore | Depends on `ShareCard`. |

## Suggested order

1. Schema first: reshape `stats.schema.ts` for audiobooks and export it from `$lib/schemas`.
2. Rebuild the calculator on `listeningStats.ts` + `LibraryBook`; derive `currentStats` from the library store.
3. Bring back `/wrapped` with the navigation store and the 5 clean slides; leave achievements and sharing for later.
4. Tokens and hex cleanup, removing barrels, while moving files.
5. Sharing: table, migration, hooks exception, `html2canvas`; decide on PDF.
6. Achievements last: they depend on everything above.
