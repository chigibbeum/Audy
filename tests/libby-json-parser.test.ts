import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { parseLibbyTimelineJson } from '#lib/utils/parsers/libbyJsonParser.ts';

// Synthetic export with the same structure as a real Libby JSON timeline export.
const fixture = readFileSync(new URL('./fixtures/libby-timeline.json', import.meta.url), 'utf8');

/** A minimal valid timeline entry; override fields per test. */
function entry(overrides: Record<string, unknown> = {}) {
	return {
		cover: { url: 'https://example.com/c.jpg', format: 'audiobook' },
		title: { text: 'Test Title', titleId: '42' },
		author: 'Test Author',
		timestamp: Date.parse('2026-04-01T10:00:00Z'),
		activity: 'Borrowed',
		...overrides
	};
}

const timeline = (...entries: unknown[]) => JSON.stringify({ version: 1, timeline: entries });

test('parses the fixture: one book per titleId, every borrow kept', () => {
	const result = parseLibbyTimelineJson(fixture);

	assert.equal(result.success, true);
	assert.deepEqual(result.errors, []);
	assert.deepEqual(result.warnings, []);
	assert.deepEqual(result.activitySummary, { borrows: 8, returns: 0, renewals: 0, holds: 0, unknown: 0 });
	assert.equal(result.books.length, 7);
	assert.equal(
		result.books.reduce((sum, book) => sum + book.borrowDates.length, 0),
		8,
		'every loan is kept, including re-borrows'
	);
});

test('reads the format from cover.format', () => {
	const { books } = parseLibbyTimelineJson(fixture);
	const formats = books.map((book) => book.format).sort();

	assert.deepEqual(formats, ['audiobook', 'audiobook', 'audiobook', 'audiobook', 'audiobook', 'ebook', 'ebook']);
});

test('a re-borrow merges into one book; another edition with the same title stays separate', () => {
	const { books } = parseLibbyTimelineJson(fixture);
	const lantern = books.filter((book) => book.title === 'The Lantern Keeper');

	assert.equal(lantern.length, 2, 'audiobook and ebook editions have different titleIds');

	const audiobook = lantern.find((book) => book.format === 'audiobook');
	assert.ok(audiobook);
	assert.deepEqual(
		audiobook.borrowDates.map((date) => date.toISOString()),
		['2026-01-12T18:34:00.000Z', '2026-03-02T09:15:00.000Z']
	);
	assert.equal(audiobook.checkoutDate.toISOString(), '2026-01-12T18:34:00.000Z', 'checkout is the first borrow');
	assert.equal(audiobook.activityDate.toISOString(), '2026-03-02T09:15:00.000Z', 'activity is the latest borrow');
});

test('uses exact timestamps and spans years', () => {
	const result = parseLibbyTimelineJson(fixture);

	assert.equal(result.dateRange.earliest?.toISOString(), '2025-12-28T22:05:00.000Z');
	assert.equal(result.dateRange.latest?.toISOString(), '2026-12-07T20:28:00.000Z');
	assert.equal(result.books[0].title, 'Small Hours', 'most recent first');
});

test('maps publisher, ISBN, cover, and library; tolerates missing details', () => {
	const { books } = parseLibbyTimelineJson(fixture);
	const rain = books.find((book) => book.title === 'Field Notes on Rain');
	const harbors = books.find((book) => book.title === 'Paper Harbors');

	assert.equal(rain?.publisher, 'Northwind Audio, Inc');
	assert.equal(rain?.isbn, '9780000000006');
	assert.equal(rain?.coverUrl, 'https://example.com/covers/1000006.jpg');
	assert.equal(rain?.library, 'Example Public Library');
	assert.ok(harbors, 'the entry without "details" still parses');
});

test('return and renewal activity fill in the loan', () => {
	const result = parseLibbyTimelineJson(
		timeline(
			entry({ timestamp: Date.parse('2026-04-01T10:00:00Z') }),
			entry({ activity: 'Renewed', timestamp: Date.parse('2026-04-20T10:00:00Z') }),
			entry({ activity: 'Returned', timestamp: Date.parse('2026-04-30T10:00:00Z') })
		)
	);

	assert.equal(result.books.length, 1);
	const [book] = result.books;
	assert.equal(book.returnDate?.toISOString(), '2026-04-30T10:00:00.000Z');
	assert.equal(book.renewalCount, 1);
	assert.deepEqual(result.activitySummary, { borrows: 1, returns: 1, renewals: 1, holds: 0, unknown: 0 });
});

test('holds alone are not loans', () => {
	const result = parseLibbyTimelineJson(
		timeline(entry({ title: { text: 'Waiting', titleId: '7' }, activity: 'Placed hold' }), entry())
	);

	assert.deepEqual(
		result.books.map((book) => book.title),
		['Test Title']
	);
	assert.equal(result.activitySummary.holds, 1);
});

test('without a titleId, books are matched by title, author, and format', () => {
	const result = parseLibbyTimelineJson(
		timeline(
			entry({ title: { text: 'No Id' } }),
			entry({ title: { text: 'No Id' }, timestamp: Date.parse('2026-06-01T10:00:00Z') }),
			entry({ title: { text: 'No Id' }, cover: { format: 'ebook' } })
		)
	);

	assert.equal(result.books.length, 2);
	assert.equal(result.books.find((book) => book.format === 'audiobook')?.borrowDates.length, 2);
});

test('a malformed entry is skipped with a warning, not a failed import', () => {
	const result = parseLibbyTimelineJson(timeline(entry({ title: { text: '' } }), entry({ timestamp: 'soon' }), entry()));

	assert.equal(result.success, true);
	assert.equal(result.books.length, 1);
	assert.equal(result.warnings.length, 2);
	assert.match(result.warnings[0], /^Entry 1: skipped/);
});

test('rejects files that are not a Libby timeline', () => {
	const notJson = parseLibbyTimelineJson('cover,title\n');
	const wrongShape = parseLibbyTimelineJson(JSON.stringify({ books: [] }));
	const empty = parseLibbyTimelineJson(timeline());

	assert.equal(notJson.success, false);
	assert.match(notJson.errors[0], /not valid JSON/);
	assert.equal(wrongShape.success, false);
	assert.match(wrongShape.errors[0], /timeline/);
	assert.equal(empty.success, false);
	assert.match(empty.errors[0], /No loans/);
});
