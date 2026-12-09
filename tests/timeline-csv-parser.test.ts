import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { parseLibbyTimelineJson } from '#lib/utils/parsers/libbyJsonParser.ts';
import { parseTimelineExport } from '#lib/utils/parsers/timelineParser.ts';

// The same synthetic loans as libby-timeline.json, in Libby's CSV export format.
const csv = readFileSync(new URL('./fixtures/libby-timeline.csv', import.meta.url), 'utf8');
const json = readFileSync(new URL('./fixtures/libby-timeline.json', import.meta.url), 'utf8');

test('parses the CSV export and keeps every borrow', () => {
	const result = parseTimelineExport(csv);

	assert.equal(result.success, true);
	assert.deepEqual(result.errors, []);
	assert.equal(result.activitySummary.borrows, 8);
	assert.equal(
		result.books.reduce((sum, book) => sum + book.borrowDates.length, 0),
		8
	);
});

test('reads quoted fields and Libby wall-clock timestamps', () => {
	const { books } = parseTimelineExport(csv);
	const smallHours = books.find((book) => book.title === 'Small Hours');

	// No time zone in the CSV: the time is read as local wall-clock time.
	assert.equal(smallHours?.checkoutDate.getFullYear(), 2026);
	assert.equal(smallHours?.checkoutDate.getMonth(), 11);
	assert.equal(smallHours?.checkoutDate.getDate(), 7);
	assert.equal(smallHours?.checkoutDate.getHours(), 20);
	assert.equal(smallHours?.checkoutDate.getMinutes(), 28);
	assert.ok(books.some((book) => book.title === 'Field Notes on Rain'), 'row with a quoted, comma-containing field');
});

test('known limits of the CSV export: no format column and no edition IDs', () => {
	const { books } = parseTimelineExport(csv);

	assert.ok(
		books.every((book) => book.format === 'ebook'),
		'every item falls back to "ebook" because the CSV has no format column'
	);

	const lantern = books.filter((book) => book.title === 'The Lantern Keeper');
	assert.equal(lantern.length, 1, 'the audiobook and ebook editions merge without titleIds');
	assert.equal(lantern[0].borrowDates.length, 3);
	assert.equal(books.length, 6, 'one fewer book than the JSON export of the same loans');
});

test('CSV and JSON exports of the same loans find the same titles', () => {
	const fromCsv = new Set(parseTimelineExport(csv).books.map((book) => book.title));
	const fromJson = new Set(parseLibbyTimelineJson(json).books.map((book) => book.title));

	assert.deepEqual([...fromCsv].sort(), [...fromJson].sort());
});
