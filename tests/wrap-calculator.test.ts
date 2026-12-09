import assert from 'node:assert/strict';
import test from 'node:test';

import { readFileSync } from 'node:fs';
import type { AudiobookMetadata } from '#lib/schemas/index.ts';
import { WrapStatsSchema } from '#lib/schemas/index.ts';
import { parseLibbyTimelineJson } from '#lib/utils/parsers/libbyJsonParser.ts';
import { calculateWrap, wrapYears, type WrapInputBook } from '#lib/utils/processors/wrapCalculator.ts';

/** Local-time date, so month bucketing doesn't depend on the test machine's zone */
const on = (year: number, month: number, day = 15) => new Date(year, month - 1, day, 12);

function book(title: string, author: string, borrows: Date[], extra: Partial<WrapInputBook> = {}): WrapInputBook {
	return { title, author, format: 'audiobook', checkoutDate: borrows[0], borrowDates: borrows, ...extra };
}

function meta(runtimeMinutes: number | null, narrators: string[] = [], genres: string[][] = []): AudiobookMetadata {
	return {
		asin: 'B000000000',
		title: 'x',
		authors: [],
		narrators,
		runtimeMinutes,
		genres,
		coverUrl: 'https://example.com/audible-cover.jpg',
		publisher: null,
		abridged: false,
		confidence: 'title'
	};
}

/** metadataFor backed by a title → metadata table */
const lookupFrom = (table: Record<string, AudiobookMetadata>) => (b: WrapInputBook) => table[b.title];

test('an empty year: zero counts, 12 empty months, no highlights', () => {
	const stats = calculateWrap([book('Old Book', 'A. Author', [on(2025, 3)])], 2026);

	assert.doesNotThrow(() => WrapStatsSchema.parse(stats));
	assert.equal(stats.bookCount, 0);
	assert.equal(stats.loanCount, 0);
	assert.deepEqual(stats.topAuthors, []);
	assert.equal(stats.longestBook, null);
	assert.equal(stats.shortestBook, null);
	assert.equal(stats.months.length, 12);
	assert.ok(stats.months.every((m) => m.bookCount === 0));
	assert.equal(stats.busiestMonth, null);
	assert.equal(stats.quietestMonth, null);
	assert.equal(stats.emptyMonthCount, 12);
});

test('a single book: longest only, busiest month only', () => {
	const stats = calculateWrap([book('Solo', 'A. Author', [on(2026, 4)], { durationMinutes: 300 })], 2026);

	assert.equal(stats.bookCount, 1);
	assert.equal(stats.longestBook?.title, 'Solo');
	assert.equal(stats.shortestBook, null, 'one book cannot be both');
	assert.deepEqual(stats.busiestMonth, { month: 4, bookCount: 1 });
	assert.equal(stats.quietestMonth, null, 'one active month cannot be both');
	assert.equal(stats.emptyMonthCount, 11);
	assert.deepEqual(stats.topAuthors, [{ name: 'A. Author', bookCount: 1, covers: [stats.longestBook] }]);
});

test('re-borrows count once per book and once per month, but every loan counts', () => {
	const stats = calculateWrap(
		[
			book('Twice in March', 'A. Author', [on(2026, 3, 2), on(2026, 3, 28)]),
			book('March and May', 'A. Author', [on(2026, 3, 5), on(2026, 5, 5)]),
			book('Spans years', 'B. Author', [on(2025, 12, 20), on(2026, 1, 3)])
		],
		2026
	);

	assert.equal(stats.bookCount, 3);
	assert.equal(stats.loanCount, 5, '2025 borrow excluded');
	assert.equal(stats.months[0].bookCount, 1, 'January');
	assert.equal(stats.months[2].bookCount, 2, 'March: two books, three loans');
	assert.equal(stats.months[4].bookCount, 1, 'May');
	assert.deepEqual(stats.topAuthors.map((a) => [a.name, a.bookCount]), [['A. Author', 2], ['B. Author', 1]]);
});

test('a plain Book without borrowDates uses its checkout date', () => {
	const plain: WrapInputBook = { title: 'CSV Book', author: 'C. Author', format: 'audiobook', checkoutDate: on(2026, 7) };
	assert.equal(calculateWrap([plain], 2026).months[6].bookCount, 1);
});

test('missing lengths: highlights use only books with a known length, and coverage says so', () => {
	const books = [
		book('Unknown Length', 'A', [on(2026, 1)]),
		book('Long', 'B', [on(2026, 2)]),
		book('Short', 'C', [on(2026, 3)]),
		book('Own Duration', 'D', [on(2026, 4)], { durationMinutes: 200 })
	];
	const stats = calculateWrap(books, 2026, { metadataFor: lookupFrom({ Long: meta(900), Short: meta(90), 'Unknown Length': meta(null) }) });

	assert.equal(stats.longestBook?.title, 'Long');
	assert.equal(stats.longestBook?.runtimeMinutes, 900);
	assert.equal(stats.shortestBook?.title, 'Short');
	assert.equal(stats.totalRuntimeMinutes, 900 + 90 + 200);
	assert.equal(stats.coverage.withRuntime, 3);
});

test('equal lengths: longest and shortest are still different books', () => {
	const stats = calculateWrap(
		[book('First', 'A', [on(2026, 1)], { durationMinutes: 600 }), book('Second', 'B', [on(2026, 2)], { durationMinutes: 600 })],
		2026
	);
	assert.equal(stats.longestBook?.title, 'First', 'earlier borrow wins the tie');
	assert.equal(stats.shortestBook?.title, 'Second');
});

test('top 5 rankings: counts, then A–Z ties, capped at 5', () => {
	const authors = ['Zed', 'Amy', 'Bea', 'Cal', 'Dee', 'Eve'];
	const books = authors.map((author, i) => book(`Book ${i}`, author, [on(2026, 1, i + 1)]));
	books.push(book('Zed Again', 'Zed', [on(2026, 2)]));

	const stats = calculateWrap(books, 2026);

	assert.deepEqual(stats.topAuthors.map((a) => a.name), ['Zed', 'Amy', 'Bea', 'Cal', 'Dee']);
	assert.equal(stats.topAuthors[0].bookCount, 2);
	assert.deepEqual(stats.topAuthors[0].covers.map((c) => c.title), ['Book 0', 'Zed Again'], 'earliest borrow first');
});

test('narrators and genres come from metadata; genres are top-level categories', () => {
	const books = [
		book('Fantasy One', 'A', [on(2026, 1)]),
		book('Fantasy Two', 'B', [on(2026, 2)]),
		book('Drama', 'C', [on(2026, 3)])
	];
	const stats = calculateWrap(books, 2026, {
		metadataFor: lookupFrom({
			'Fantasy One': meta(600, ['Rob Inglis'], [
				['Science Fiction & Fantasy', 'Fantasy'],
				['Science Fiction & Fantasy', 'Fantasy', 'Epic'],
				['Teen & Young Adult']
			]),
			'Fantasy Two': meta(500, ['Rob Inglis', 'Andy Serkis'], [['Science Fiction & Fantasy', 'Fantasy']]),
			Drama: meta(120, ['Full Cast', 'Full Cast Full Cast'], [['Literature & Fiction', 'Drama & Plays']])
		})
	});

	assert.deepEqual(
		stats.topGenres.map((g) => [g.name, g.bookCount]),
		[['Science Fiction & Fantasy', 2], ['Literature & Fiction', 1], ['Teen & Young Adult', 1]],
		'a book counts once per genre, however many paths lead there'
	);
	assert.deepEqual(stats.topNarrators.map((n) => [n.name, n.bookCount]), [['Rob Inglis', 2], ['Andy Serkis', 1]], '"Full Cast" is not a narrator');
	assert.equal(stats.coverage.withNarrators, 2);
	assert.equal(stats.coverage.withGenres, 3);
});

test('a book’s own genre and narrators apply when there is no metadata', () => {
	const stats = calculateWrap(
		[book('Manual', 'A', [on(2026, 1)], { genre: 'Mystery', narrators: ['Jane Reader', 'jane reader'] })],
		2026
	);
	assert.deepEqual(stats.topGenres.map((g) => g.name), ['Mystery']);
	assert.deepEqual(stats.topNarrators.map((n) => [n.name, n.bookCount]), [['Jane Reader', 1]], 'case-insensitive duplicates merge');
});

test('busiest and quietest months: earliest month wins ties; empty months are not "quietest"', () => {
	const books = [
		book('J1', 'A', [on(2026, 1)]),
		book('J2', 'A', [on(2026, 1)]),
		book('M1', 'A', [on(2026, 3)]),
		book('M2', 'A', [on(2026, 3)]),
		book('O1', 'A', [on(2026, 10)]),
		book('D1', 'A', [on(2026, 12)])
	];
	const stats = calculateWrap(books, 2026);

	assert.deepEqual(stats.busiestMonth, { month: 1, bookCount: 2 });
	assert.deepEqual(stats.quietestMonth, { month: 10, bookCount: 1 });
	assert.equal(stats.emptyMonthCount, 8);
});

test('covers: the Libby cover and color, falling back to Audible’s cover', () => {
	const books = [
		book('Libby Cover', 'A', [on(2026, 1)], { coverUrl: 'https://example.com/libby.jpg', coverColor: '#2f4858' }),
		book('No Cover', 'B', [on(2026, 2)])
	];
	const stats = calculateWrap(books, 2026, { metadataFor: lookupFrom({ 'Libby Cover': meta(10), 'No Cover': meta(20) }) });
	const [first, second] = [stats.topAuthors.find((a) => a.name === 'A')!.covers[0], stats.topAuthors.find((a) => a.name === 'B')!.covers[0]];

	assert.equal(first.coverUrl, 'https://example.com/libby.jpg');
	assert.equal(first.coverColor, '#2f4858');
	assert.equal(second.coverUrl, 'https://example.com/audible-cover.jpg');
	assert.equal(second.coverColor, null);
});

test('the synthetic Libby fixture produces a valid wrap', () => {
	const parsed = parseLibbyTimelineJson(readFileSync(new URL('./fixtures/libby-timeline.json', import.meta.url), 'utf8'));
	const years = new Set(parsed.books.flatMap((b) => b.borrowDates.map((d) => d.getFullYear())));

	for (const year of years) {
		const stats = WrapStatsSchema.parse(calculateWrap(parsed.books, year));
		assert.ok(stats.bookCount > 0, `${year} has books`);
		assert.equal(stats.months.reduce((n, m) => n + m.bookCount, 0) >= stats.bookCount, true);
	}
	assert.ok(parsed.books.some((b) => b.coverColor), 'cover colors survive parsing');
});

test('a year still in progress: the current month counts but cannot be the quietest or empty', () => {
	const books = [
		book('Jan A', 'A', [on(2026, 1)]),
		book('Jan B', 'A', [on(2026, 1)]),
		book('Feb', 'A', [on(2026, 2)]),
		book('Mar A', 'A', [on(2026, 3)]),
		book('Mar B', 'A', [on(2026, 3)]),
		book('Dec', 'A', [on(2026, 12, 2)])
	];

	const midDecember = calculateWrap(books, 2026, { asOf: on(2026, 12, 9) });
	assert.equal(midDecember.completeMonthCount, 11);
	assert.deepEqual(midDecember.quietestMonth, { month: 2, bookCount: 1 }, 'December ties February but is not over');
	assert.equal(midDecember.months[11].bookCount, 1, 'December still shows its books');
	assert.equal(midDecember.emptyMonthCount, 11 - 3, 'April–November');

	const complete = calculateWrap(books, 2026, { asOf: on(2027, 1, 2) });
	assert.equal(complete.completeMonthCount, 12);
	assert.equal(complete.emptyMonthCount, 12 - 4);

	assert.equal(calculateWrap(books, 2026).completeMonthCount, 12, 'no asOf: the year is complete');
});

test('in its first month, a year has no quietest month and no empty months yet', () => {
	const stats = calculateWrap([book('New Year', 'A', [on(2027, 1, 2)])], 2027, { asOf: on(2027, 1, 20) });
	assert.equal(stats.completeMonthCount, 0);
	assert.equal(stats.quietestMonth, null);
	assert.equal(stats.emptyMonthCount, 0);
	assert.deepEqual(stats.busiestMonth, { month: 1, bookCount: 1 });
});

test('wrapYears lists every year with a borrow, re-borrows included', () => {
	const books = [book('Spans', 'A', [on(2024, 12), on(2026, 2)]), book('Plain', 'B', [on(2025, 5)], { borrowDates: undefined })];
	assert.deepEqual(wrapYears(books), [2026, 2025, 2024]);
});

test('the parts of a split book count as one book', () => {
	const stats = calculateWrap(
		[
			book('Morning Star, Part 2 of 2', 'Pierce Brown', [on(2026, 3)]),
			book('Morning Star, Part 1 of 2', 'Pierce Brown', [on(2026, 2)]),
			book('Shield of Sparrows, Part 1 of 2', 'Devney Perry', [on(2026, 5)]),
			book('Golden Son', 'Pierce Brown', [on(2026, 1)], { durationMinutes: 1000 }),
			book('Morning Star, Part 1 of 2', 'Someone Else', [on(2026, 6)])
		],
		2026,
		{
			// Only Pierce Brown's parts were found on Audible
			metadataFor: (b) =>
				b.author === 'Pierce Brown'
					? lookupFrom({
							'Morning Star, Part 1 of 2': meta(586, ['Full Cast', 'Chris Davenport'], [['Science Fiction & Fantasy']]),
							'Morning Star, Part 2 of 2': meta(629, ['Julie-Ann Elliott'], [['Science Fiction & Fantasy'], ['Teen']])
						})(b)
					: undefined
		}
	);

	assert.doesNotThrow(() => WrapStatsSchema.parse(stats));
	assert.equal(stats.bookCount, 4, 'Morning Star once, Shield of Sparrows once, Golden Son, another author\'s book');
	assert.equal(stats.loanCount, 5, 'every loan still counts');
	assert.deepEqual(stats.topAuthors.map((a) => [a.name, a.bookCount]).slice(0, 1), [['Pierce Brown', 2]]);

	const morningStar = stats.topAuthors[0].covers.find((cover) => cover.title === 'Morning Star');
	assert.ok(morningStar, 'shown under its own title, without the part');
	assert.equal(morningStar.runtimeMinutes, 586 + 629, 'lengths add up');
	assert.deepEqual(morningStar.narrators, ['Chris Davenport', 'Julie-Ann Elliott']);
	assert.equal(stats.longestBook?.title, 'Morning Star');

	assert.deepEqual(
		stats.months.filter((m) => m.bookCount > 0).map((m) => m.month),
		[1, 2, 3, 5, 6],
		'a book counts in every month one of its parts was borrowed'
	);
	assert.deepEqual(stats.topGenres.map((g) => [g.name, g.bookCount]), [['Science Fiction & Fantasy', 1], ['Teen', 1]]);
});
