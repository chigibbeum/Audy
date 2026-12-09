import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { get } from 'svelte/store';

import type { AudiobookMetadata } from '#lib/schemas/index.ts';
import {
	createWrapStore,
	deriveLookupScope,
	deriveUnmatchedBooks,
	deriveWrapStats
} from '#lib/stores/wrap.store.ts';

const fixture = readFileSync(new URL('./fixtures/libby-timeline.json', import.meta.url), 'utf8');
const exportFile = () => new File([fixture], 'libbytimeline-test.json', { type: 'application/json' });

const metadata = (title: string, runtimeMinutes: number): AudiobookMetadata => ({
	asin: 'B000TEST00',
	title,
	authors: [],
	narrators: ['N. Reader'],
	runtimeMinutes,
	genres: [['Literature & Fiction']],
	coverUrl: null,
	publisher: null,
	abridged: false,
	confidence: 'title'
});

/** Route stand-in: every other title matches */
function stubRoute() {
	let n = 0;
	const titles: string[] = [];
	const fetchFn = (async (input: string | URL | Request) => {
		const title = new URL(String(input), 'http://localhost').searchParams.get('title')!;
		titles.push(title);
		n += 1;
		return Response.json({ match: n % 2 === 1 ? metadata(title, 100 * n) : null });
	}) as typeof fetch;
	return { fetchFn, titles };
}

function setup(fetchFn?: typeof fetch, storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null = null) {
	const store = createWrapStore({ fetchFn, retryDelayMs: 0, now: () => new Date(2030, 0, 1), storage });
	return {
		store,
		stats: deriveWrapStats(store),
		unmatched: deriveUnmatchedBooks(store),
		scope: deriveLookupScope(store)
	};
}

test('importing an export selects its newest year and computes stats without lookups', async () => {
	const { store, stats } = setup();
	await store.importFile(exportFile());

	const state = get(store);
	assert.equal(state.status, 'ready');
	assert.equal(state.dataSource, 'json');
	assert.equal(state.year, state.years[0]);
	assert.ok(state.years.length >= 1);

	const wrap = get(stats);
	assert.ok(wrap && wrap.bookCount > 0);
	assert.equal(wrap.coverage.withRuntime, 0, 'nothing looked up yet');
});

test('a file that is not an export becomes a readable error', async () => {
	const { store } = setup();
	await store.importFile(new File(['{"hello":1}'], 'other.json', { type: 'application/json' }));

	const state = get(store);
	assert.equal(state.status, 'error');
	assert.ok(state.errors.length > 0);
	assert.equal(state.year, null);
});

test('a lookup fills in metadata, lists unmatched books, and skips them next time', async () => {
	const { fetchFn, titles } = stubRoute();
	const { store, stats, unmatched, scope } = setup(fetchFn);
	await store.importFile(exportFile());
	const total = get(scope).candidates;
	assert.equal(get(scope).resolved, 0);
	assert.ok(total > 0);

	await store.startLookup();

	const state = get(store);
	assert.equal(state.lookup.status, 'done');
	assert.equal(state.lookup.progress?.done, total);
	assert.equal(titles.length, total, 'one request per distinct audiobook');
	assert.equal(get(scope).resolved, total);

	const wrap = get(stats)!;
	assert.equal(wrap.coverage.withRuntime, state.lookup.progress?.matched);
	assert.ok(wrap.longestBook, 'a matched length becomes a highlight');
	assert.equal(get(unmatched).length, state.lookup.progress?.unmatched);

	await store.startLookup();
	assert.equal(titles.length, total, 'nothing is looked up twice');
});

test('when every lookup fails, the lookup is marked unavailable and the wrap still works', async () => {
	const fetchFn = (async () => new Response('{}', { status: 502 })) as typeof fetch;
	const { store, stats } = setup(fetchFn);
	await store.importFile(exportFile());

	await store.startLookup();

	assert.equal(get(store).lookup.status, 'unavailable');
	assert.ok(get(stats)!.bookCount > 0);
});

test('stopping keeps results so far; reset clears everything', async () => {
	const { store } = setup();
	let calls = 0;
	const stoppable = createWrapStore({
		retryDelayMs: 0,
		storage: null,
		fetchFn: (async (input: string | URL | Request) => {
			calls += 1;
			// Requests 1–3 start together; stop when the fourth goes out, after the first has landed
			if (calls === 4) stoppable.stopLookup();
			const title = new URL(String(input), 'http://localhost').searchParams.get('title')!;
			return Response.json({ match: metadata(title, 60) });
		}) as typeof fetch
	});
	await stoppable.importFile(exportFile());

	await stoppable.startLookup();

	const state = get(stoppable);
	assert.equal(state.lookup.status, 'stopped');
	assert.ok(state.lookup.results.size >= 1 && state.lookup.results.size < get(deriveLookupScope(stoppable)).candidates);

	stoppable.reset();
	assert.equal(get(stoppable).status, 'empty');
	assert.equal(get(stoppable).lookup.results.size, 0);
	assert.equal(get(store).status, 'empty', 'stores are independent');
});

/** In-memory stand-in for localStorage */
function memoryStorage() {
	const items = new Map<string, string>();
	return {
		items,
		getItem: (key: string) => items.get(key) ?? null,
		setItem: (key: string, value: string) => void items.set(key, value),
		removeItem: (key: string) => void items.delete(key)
	};
}

/** Route stand-in: title searches find nothing; ASIN B07CMGS56M is a known product */
function stubNoMatchRoute() {
	const asins: string[] = [];
	const fetchFn = (async (input: string | URL | Request) => {
		const params = new URL(String(input), 'http://localhost').searchParams;
		const asin = params.get('asin');
		if (asin) {
			asins.push(asin);
			return Response.json({ match: asin === 'B07CMGS56M' ? { ...metadata('From Audible', 823), asin } : null });
		}
		return Response.json({ match: null });
	}) as typeof fetch;
	return { fetchFn, asins };
}

test('details filled in by hand count in the wrap, survive a new import, and can be removed', async () => {
	const storage = memoryStorage();
	const { fetchFn } = stubNoMatchRoute();
	const { store, stats, unmatched } = setup(fetchFn, storage);
	await store.importFile(exportFile());
	await store.startLookup();

	const [first] = get(unmatched);
	assert.ok(first, 'every book is unmatched');
	assert.equal(first.manual, null);
	const before = get(stats)!.coverage.withRuntime;

	assert.match(
		store.fillByHand(first.key, first.book, { hours: '', minutes: '', narrators: ' ', genre: '' }) ?? '',
		/at least/,
		'an empty form is refused'
	);
	assert.match(store.fillByHand(first.key, first.book, { hours: '1', minutes: '75', narrators: '', genre: '' }) ?? '', /Minutes/);

	assert.equal(store.fillByHand(first.key, first.book, { hours: '13', minutes: '42', narrators: 'Ann Reader, Bo Voice', genre: 'Fiction' }), null);

	const filled = get(unmatched).find((item) => item.key === first.key)!;
	assert.equal(filled.manual?.runtimeMinutes, 13 * 60 + 42);
	assert.deepEqual(filled.manual?.narrators, ['Ann Reader', 'Bo Voice']);
	assert.equal(filled.manual?.confidence, 'manual');
	assert.equal(get(stats)!.coverage.withRuntime, before + 1, 'the length now counts');
	assert.ok(storage.items.size === 1, 'saved to storage');

	// A later visit: a new store reads the saved details back
	const later = setup(fetchFn, storage);
	await later.store.importFile(exportFile());
	assert.equal(get(later.store).manual.get(first.key)?.runtimeMinutes, 13 * 60 + 42);
	later.store.reset();
	assert.equal(get(later.store).manual.size, 1, 'starting over keeps details you typed');

	store.clearManual(first.key);
	assert.equal(get(unmatched).find((item) => item.key === first.key)?.manual, null);
	assert.equal(get(stats)!.coverage.withRuntime, before);
	assert.equal(storage.items.size, 0, 'nothing left in storage');
});

test('on a later visit, books filled in by hand are listed but never sent to Audible again', async () => {
	const storage = memoryStorage();
	const first = setup(stubNoMatchRoute().fetchFn, storage);
	await first.store.importFile(exportFile());
	await first.store.startLookup();
	const [book] = get(first.unmatched);
	assert.equal(first.store.fillByHand(book.key, book.book, { hours: '9', minutes: '0', narrators: '', genre: '' }), null);

	const titles: string[] = [];
	const later = setup(
		(async (input: string | URL | Request) => {
			titles.push(new URL(String(input), 'http://localhost').searchParams.get('title') ?? '');
			return Response.json({ match: null });
		}) as typeof fetch,
		storage
	);
	await later.store.importFile(exportFile());

	assert.deepEqual(
		get(later.unmatched).map((item) => item.key),
		[book.key],
		'listed before any lookup, so its details can be changed or removed'
	);
	const scope = get(deriveLookupScope(later.store));
	assert.equal(scope.resolved, 1, 'counts as resolved');

	await later.store.startLookup();
	assert.ok(!titles.includes(book.book.title), 'its title is not sent');
	assert.equal(titles.length, scope.candidates - 1);
});

test('details from an Audible link send only the ASIN', async () => {
	const { fetchFn, asins } = stubNoMatchRoute();
	const { store, unmatched } = setup(fetchFn);
	await store.importFile(exportFile());
	await store.startLookup();
	const [first] = get(unmatched);

	assert.equal(await store.fillFromAudible(first.key, 'not a link'), 'invalid');
	assert.equal(await store.fillFromAudible(first.key, 'https://www.audible.com/pd/B000000000'), 'not-found');
	assert.equal(
		await store.fillFromAudible(first.key, 'https://www.audible.com.au/pd/The-Lost-Flowers-Audiobook/B07CMGS56M?qid=1&ref=x'),
		'ok'
	);

	assert.deepEqual(asins, ['B000000000', 'B07CMGS56M']);
	const filled = get(unmatched).find((item) => item.key === first.key)!;
	assert.equal(filled.manual?.runtimeMinutes, 823);
	assert.equal(filled.manual?.confidence, 'manual');
});
