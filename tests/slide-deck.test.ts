import assert from 'node:assert/strict';
import test from 'node:test';

import type { AudiobookMetadata } from '#lib/schemas/index.ts';
import { calculateWrap, type WrapInputBook } from '#lib/utils/processors/wrapCalculator.ts';
import {
	buildSlides,
	describeSlide,
	hoursComparison,
	hoursFigure,
	minutesFigure,
	minutesPerBook,
	slideFilename
} from '#lib/utils/slides/slideDeck.ts';

const on = (month: number, day = 15) => new Date(2026, month - 1, day, 12);
const book = (title: string, author: string, month: number): WrapInputBook => ({
	title,
	author,
	format: 'audiobook',
	checkoutDate: on(month),
	borrowDates: [on(month)]
});
const meta = (runtimeMinutes: number): AudiobookMetadata => ({
	asin: 'B000TEST00',
	title: 'x',
	authors: [],
	narrators: ['N. Reader'],
	runtimeMinutes,
	genres: [['Mystery, Thriller & Suspense', 'Thriller & Suspense']],
	coverUrl: null,
	publisher: null,
	abridged: false,
	confidence: 'title'
});

const books = [book('Alpha', 'Ada Finch', 1), book('Beta', 'Ada Finch', 1), book('Gamma', 'Sam Hale', 3)];

test('without looked-up details, only the author and month slides are built', () => {
	const { slides, skipped } = buildSlides(calculateWrap(books, 2026));

	assert.deepEqual(slides.map((s) => s.id), ['authors', 'busiest', 'quietest']);
	assert.deepEqual(skipped.map((s) => s.id), ['hours', 'minutes', 'genres', 'narrators', 'lengths']);
	assert.ok(skipped.every((s) => /lookup/.test(s.reason)));
});

test('with details, all eight slides are built in order', () => {
	const runtimes: Record<string, number> = { Alpha: 600, Beta: 300, Gamma: 45 };
	const stats = calculateWrap(books, 2026, { metadataFor: (b) => meta(runtimes[b.title]) });

	const { slides, skipped } = buildSlides(stats);

	assert.deepEqual(slides.map((s) => s.id), ['hours', 'minutes', 'authors', 'genres', 'narrators', 'lengths', 'busiest', 'quietest']);
	assert.deepEqual(skipped, []);
});

test('an empty year builds no slides and says why', () => {
	const { slides, skipped } = buildSlides(calculateWrap(books, 2020));
	assert.deepEqual(slides, []);
	assert.equal(skipped.length, 8);
	assert.ok(skipped.some((s) => s.reason === 'No books this year.'));
});

test('a year in progress: month slides know the current month', () => {
	const stats = calculateWrap(books, 2026, { asOf: new Date(2026, 11, 9) });
	const busiest = buildSlides(stats).slides.find((s) => s.id === 'busiest');

	assert.equal(busiest?.kind, 'month');
	assert.equal(busiest?.kind === 'month' && busiest.inProgressMonth, 12);
	assert.match(describeSlide(busiest!), /^Your busiest month, 2026 so far: January, with 2 books\.$/);
});

test('descriptions read every item; filenames name year, slide and size', () => {
	const stats = calculateWrap(books, 2026, { metadataFor: (b) => meta(b.title === 'Gamma' ? 45 : 600) });
	const { slides } = buildSlides(stats);
	const authors = slides.find((s) => s.id === 'authors')!;
	const lengths = slides.find((s) => s.id === 'lengths')!;

	assert.equal(describeSlide(authors), 'Your top authors, 2026: 1. Ada Finch, 2 books; 2. Sam Hale, 1 book.');
	assert.equal(
		describeSlide(lengths),
		'Your longest and shortest books, 2026. Longest: Alpha by Ada Finch, 10 h. Shortest: Gamma by Sam Hale, 45 min.'
	);
	assert.equal(slideFilename(authors, 'story'), 'audy-2026-top-authors-story');
	assert.equal(slideFilename(lengths, 'square'), 'audy-2026-longest-and-shortest-square');
});

test('hours slide: total of known lengths, with partial coverage spelled out', () => {
	const runtimes: Record<string, number | null> = { Alpha: 3000, Beta: 600, Gamma: null };
	const stats = calculateWrap(books, 2026, {
		metadataFor: (b) => (runtimes[b.title] === null ? null : meta(runtimes[b.title]!))
	});
	const hours = buildSlides(stats).slides.find((s) => s.id === 'hours')!;

	assert.equal(hours.title, 'Hours listened');
	assert.equal(
		describeSlide(hours),
		'Hours listened, 2026: 60 hours. That’s more than 2 days, nonstop. Across the 2 of 3 books with a known length.'
	);
	assert.equal(slideFilename(hours, 'story'), 'audy-2026-hours-listened-story');
});

test('hours figure: minutes under an hour, singular units, no comparison under two days', () => {
	assert.deepEqual(hoursFigure(45), { value: '45', unit: 'minutes' });
	assert.deepEqual(hoursFigure(60), { value: '1', unit: 'hour' });
	assert.deepEqual(hoursFigure(75_000), { value: '1,250', unit: 'hours' });
	assert.equal(hoursComparison(47 * 60), null);
	assert.equal(hoursComparison(14 * 24 * 60 + 5), 'That’s more than 14 days, nonstop.');
});

test('minutes slide: the same total in exact minutes, with the average per book', () => {
	const runtimes: Record<string, number | null> = { Alpha: 3000, Beta: 601, Gamma: null };
	const stats = calculateWrap(books, 2026, {
		metadataFor: (b) => (runtimes[b.title] === null ? null : meta(runtimes[b.title]!))
	});
	const minutes = buildSlides(stats).slides.find((s) => s.id === 'minutes')!;

	assert.equal(minutes.title, 'Minutes listened');
	assert.equal(
		describeSlide(minutes),
		'Minutes listened, 2026: 3,601 minutes. That’s about 1,801 minutes per book. Across the 2 of 3 books with a known length.'
	);
	assert.equal(slideFilename(minutes, 'square'), 'audy-2026-minutes-listened-square');
});

test('minutes figure: never rounded to hours; no per-book average for a single book', () => {
	assert.deepEqual(minutesFigure(75_000), { value: '75,000', unit: 'minutes' });
	assert.deepEqual(minutesFigure(1), { value: '1', unit: 'minute' });
	assert.equal(minutesPerBook({ totalMinutes: 600, booksWithRuntime: 1 }), null);
	assert.equal(minutesPerBook({ totalMinutes: 900, booksWithRuntime: 2 }), 'That’s about 450 minutes per book.');
});
