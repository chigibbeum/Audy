/**
 * Checks the parsers against your own Libby export, which never enters the repo.
 * Skipped unless you point it at the files:
 *
 *   PowerShell:
 *     $env:AUDY_LIBBY_JSON = "C:\path\to\libbytimeline-....json"
 *     $env:AUDY_LIBBY_CSV  = "C:\path\to\libbytimeline-....csv"   # optional
 *     npm test
 *
 * Assertions and test names only report counts and consistency, never titles.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { parseLibbyTimelineJson } from '#lib/utils/parsers/libbyJsonParser.ts';
import { parseTimelineExport } from '#lib/utils/parsers/timelineParser.ts';
import { WrapStatsSchema } from '#lib/schemas/index.ts';
import { calculateWrap } from '#lib/utils/processors/wrapCalculator.ts';

const jsonPath = process.env.AUDY_LIBBY_JSON;
const csvPath = process.env.AUDY_LIBBY_CSV;
const skipJson = jsonPath ? false : 'set AUDY_LIBBY_JSON to run against a real export';
const skipBoth = jsonPath && csvPath ? false : 'set AUDY_LIBBY_JSON and AUDY_LIBBY_CSV to compare exports';

test('real JSON export parses cleanly', { skip: skipJson }, () => {
	const raw = readFileSync(jsonPath!, 'utf8');
	const entryCount = (JSON.parse(raw) as { timeline: unknown[] }).timeline.length;
	const result = parseLibbyTimelineJson(raw);

	assert.equal(result.success, true);
	assert.deepEqual(result.errors, []);
	assert.equal(result.warnings.length, 0, 'every entry matched the expected shape');
	assert.equal(result.activitySummary.unknown, 0, 'every activity type was recognized');

	const summarized = Object.values(result.activitySummary).reduce((sum, n) => sum + n, 0);
	assert.equal(summarized, entryCount, 'every entry was counted');

	const loans = result.books.reduce((sum, book) => sum + book.borrowDates.length, 0);
	assert.equal(loans, result.activitySummary.borrows, 'every borrow is kept on a book');
	assert.ok(result.books.length <= entryCount);
	assert.ok(result.books.every((book) => !Number.isNaN(book.checkoutDate.getTime())));
});

test('real CSV and JSON exports describe the same loans', { skip: skipBoth }, () => {
	const fromJson = parseLibbyTimelineJson(readFileSync(jsonPath!, 'utf8'));
	const fromCsv = parseTimelineExport(readFileSync(csvPath!, 'utf8'));

	assert.equal(fromCsv.activitySummary.borrows, fromJson.activitySummary.borrows);

	const titles = (books: { title: string }[]) => [...new Set(books.map((book) => book.title))].sort();
	assert.deepEqual(titles(fromCsv.books), titles(fromJson.books));
});

test('real JSON export produces a valid wrap for every year it covers', { skip: skipJson }, () => {
	const { books } = parseLibbyTimelineJson(readFileSync(jsonPath!, 'utf8'));
	const years = [...new Set(books.flatMap((book) => book.borrowDates.map((date) => date.getFullYear())))];
	assert.ok(years.length > 0);

	let booksAcrossYears = 0;
	for (const year of years) {
		const stats = WrapStatsSchema.parse(calculateWrap(books, year));
		booksAcrossYears += stats.bookCount;
		assert.ok(stats.topAuthors.length > 0, 'every active year has a top author');
		assert.ok(stats.busiestMonth, 'every active year has a busiest month');
		// No metadata looked up here: length, narrator and genre slides stay empty
		assert.equal(stats.coverage.withRuntime, 0);
		assert.equal(stats.longestBook, null);
	}
	assert.ok(booksAcrossYears >= books.length, 'every book lands in at least one year');
});
