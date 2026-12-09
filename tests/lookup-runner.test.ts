import assert from 'node:assert/strict';
import test from 'node:test';

import type { AudiobookMetadata, Book } from '#lib/schemas/index.ts';
import { lookupKey, runLookups, toLookupQuery, type LookupProgress } from '#lib/utils/metadata/lookupRunner.ts';

const audiobook = (title: string, extra: Partial<Book> = {}): Book => ({
	title,
	author: 'A. Author',
	format: 'audiobook',
	checkoutDate: new Date(2026, 0, 5),
	...extra
});

const match = (title: string): AudiobookMetadata => ({
	asin: 'B000TEST00',
	title,
	authors: ['A. Author'],
	narrators: ['N. Reader'],
	runtimeMinutes: 480,
	genres: [['Literature & Fiction']],
	coverUrl: null,
	publisher: null,
	abridged: false,
	confidence: 'title'
});

/** Stand-in for Audy's route: answers per title, records every query */
function stubRoute(answer: (params: URLSearchParams) => Response | Promise<Response>) {
	const calls: URLSearchParams[] = [];
	const fetchFn = (async (input: string | URL | Request) => {
		const url = new URL(String(input), 'http://localhost');
		assert.equal(url.pathname, '/api/audiobook-metadata');
		calls.push(url.searchParams);
		return answer(url.searchParams);
	}) as typeof fetch;
	return { fetchFn, calls };
}

test('lookup keys: the same ISBN or title and author share one lookup', () => {
	assert.equal(lookupKey({ title: 'X', author: 'Y', isbn: '978-0-00-000000-2' }), 'isbn:9780000000002');
	assert.equal(lookupKey({ title: ' Book ', author: 'Author' }), lookupKey({ title: 'book', author: 'AUTHOR' }));
});

test('queries carry only title, author, ISBN and publisher, and drop invalid values', () => {
	const query = toLookupQuery(audiobook('T', { isbn: 'not-an-isbn', publisher: 'P', library: 'My Library', author: 'Unknown Author' }));
	assert.deepEqual(query, { title: 'T', publisher: 'P' });
	assert.deepEqual(toLookupQuery(audiobook('T', { isbn: '9780000000002' }))?.isbn, '9780000000002');
});

test('looks up each audiobook once, skipping ebooks, duplicates and known keys', async () => {
	const { fetchFn, calls } = stubRoute((params) =>
		Response.json({ match: params.get('title') === 'Found' ? match('Found') : null })
	);
	const results = new Map<string, AudiobookMetadata | null>();
	const books = [
		audiobook('Found'),
		audiobook('Found'),
		audiobook('Missing'),
		audiobook('Ebook', { format: 'ebook' }),
		audiobook('Done Before')
	];

	const progress = await runLookups(books, {
		fetchFn,
		skip: new Set([lookupKey(audiobook('Done Before'))]),
		onResult: (key, value) => results.set(key, value)
	});

	assert.deepEqual(progress, { done: 2, total: 2, matched: 1, unmatched: 1, failed: 0 });
	assert.equal(calls.length, 2);
	assert.equal(results.get(lookupKey(audiobook('Found')))?.title, 'Found');
	assert.equal(results.get(lookupKey(audiobook('Missing'))), null, '"no match" is a result');
});

test('a failure is retried once; a second failure is counted and not reported as a result', async () => {
	const attempts = new Map<string, number>();
	const { fetchFn } = stubRoute((params) => {
		const title = params.get('title')!;
		const n = (attempts.get(title) ?? 0) + 1;
		attempts.set(title, n);
		if (title === 'Flaky' && n === 1) return new Response('{}', { status: 502 });
		if (title === 'Down') return new Response('{}', { status: 502 });
		return Response.json({ match: match(title) });
	});
	const reported: string[] = [];

	const progress = await runLookups([audiobook('Flaky'), audiobook('Down')], {
		fetchFn,
		retryDelayMs: 0,
		onResult: (key) => reported.push(key)
	});

	assert.equal(attempts.get('Flaky'), 2);
	assert.equal(attempts.get('Down'), 2);
	assert.deepEqual(progress, { done: 2, total: 2, matched: 1, unmatched: 0, failed: 1 });
	assert.deepEqual(reported, [lookupKey(audiobook('Flaky'))], 'failures stay unreported so a later run retries them');
});

test('a rejected query (4xx) is not retried', async () => {
	const { fetchFn, calls } = stubRoute(() => new Response('{}', { status: 400 }));
	const progress = await runLookups([audiobook('Bad')], { fetchFn, retryDelayMs: 0 });
	assert.equal(calls.length, 1);
	assert.equal(progress.failed, 1);
});

test('progress is reported from 0 to the end, and concurrency is respected', async () => {
	let inFlight = 0;
	let maxInFlight = 0;
	const { fetchFn } = stubRoute(async () => {
		inFlight += 1;
		maxInFlight = Math.max(maxInFlight, inFlight);
		await new Promise((resolve) => setTimeout(resolve, 5));
		inFlight -= 1;
		return Response.json({ match: null });
	});
	const updates: LookupProgress[] = [];
	const books = Array.from({ length: 7 }, (_, i) => audiobook(`Book ${i}`));

	await runLookups(books, { fetchFn, concurrency: 3, onProgress: (p) => updates.push(p) });

	assert.equal(maxInFlight, 3);
	assert.deepEqual(updates.map((p) => p.done), [0, 1, 2, 3, 4, 5, 6, 7]);
});

test('stopping cancels the rest without counting them', async () => {
	const controller = new AbortController();
	const { fetchFn, calls } = stubRoute((params) => {
		if (params.get('title') === 'Book 1') controller.abort();
		return Response.json({ match: null });
	});
	const books = Array.from({ length: 6 }, (_, i) => audiobook(`Book ${i}`));

	const progress = await runLookups(books, { fetchFn, concurrency: 1, signal: controller.signal });

	assert.equal(calls.length, 2);
	assert.equal(progress.done, 1, 'the request in flight when stopped is not counted');
	assert.equal(progress.total, 6);
});
