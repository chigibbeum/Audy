import assert from 'node:assert/strict';
import test from 'node:test';

import type { AudibleProduct } from '#lib/schemas/index.ts';
import { AudibleUnavailableError, CATALOG_HOSTS, createAudibleLookup, lookupAsin } from '#lib/server/audibleLookup.ts';
import { hobbitSearch, inglisEdition, serkisEdition } from './fixtures/audible-products.ts';

/**
 * A stand-in for Audible's stores: answers by query parameter (and store
 * host) and records each request. Unless `respond` uses the host, every
 * store gives the same answer.
 */
function stubAudible(respond: (params: URLSearchParams, host: string, path: string) => Response | Promise<Response>) {
	const requests: URLSearchParams[] = [];
	const hosts: string[] = [];
	const fetchFn = (async (input: string | URL | Request) => {
		const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
		assert.ok((CATALOG_HOSTS as readonly string[]).includes(url.hostname), `unexpected host ${url.hostname}`);
		assert.match(url.pathname, /^\/1\.0\/catalog\/products(\/[A-Z0-9]+)?$/);
		requests.push(url.searchParams);
		hosts.push(url.hostname);
		return respond(url.searchParams, url.hostname, url.pathname);
	}) as typeof fetch;
	return { fetchFn, requests, hosts };
}

const product = (asin: string, title: string, author: string, runtime: number): AudibleProduct => ({
	asin,
	title,
	authors: [{ name: author }],
	narrators: [{ name: 'A. Narrator' }],
	runtime_length_min: runtime,
	format_type: 'unabridged',
	language: 'english'
});

const products = (...items: unknown[]) => Response.json({ products: items });

test('an ISBN that Audible knows finds the exact edition', async () => {
	const { fetchFn, requests } = stubAudible((params) =>
		params.get('keywords') === '9781470337582' ? products(inglisEdition) : products()
	);
	const lookup = createAudibleLookup(fetchFn);

	const match = await lookup({ title: 'The Hobbit', author: 'Tolkien', isbn: '978-1-4703-3758-2' });

	assert.equal(match?.asin, inglisEdition.asin);
	assert.equal(match?.confidence, 'isbn');
	assert.equal(requests.length, 1, 'no title search needed');
	assert.match(requests[0].get('response_groups') ?? '', /category_ladders/);
});

test('an unknown ISBN falls back to a title and author search', async () => {
	const { fetchFn, requests } = stubAudible((params) => (params.has('keywords') ? products() : products(...hobbitSearch)));
	const lookup = createAudibleLookup(fetchFn);

	const match = await lookup({ title: 'The Hobbit', author: 'Tolkien', isbn: '9780000000000', publisher: 'Recorded Books' });

	assert.equal(match?.asin, serkisEdition.asin);
	assert.equal(match?.confidence, 'publisher');
	assert.equal(requests.length, 2);
	assert.equal(requests[1].get('title'), 'The Hobbit');
	assert.equal(requests[1].get('author'), 'Tolkien');
});

test('an ISBN hit with a different title is not trusted', async () => {
	const { fetchFn } = stubAudible((params) => (params.has('keywords') ? products(inglisEdition) : products()));
	const lookup = createAudibleLookup(fetchFn);

	assert.equal(await lookup({ title: 'Some Other Book', isbn: '9781470337582' }), null);
});

test('malformed products are skipped, not fatal', async () => {
	const { fetchFn } = stubAudible(() => products({ title: 'missing asin' }, serkisEdition));
	const lookup = createAudibleLookup(fetchFn);

	assert.equal((await lookup({ title: 'The Hobbit' }))?.asin, serkisEdition.asin);
});

test('results are cached, including "no match"', async () => {
	const { fetchFn, requests, hosts } = stubAudible(() => products());
	const lookup = createAudibleLookup(fetchFn);

	assert.equal(await lookup({ title: 'Nothing Here' }), null);
	assert.equal(await lookup({ title: 'Nothing Here' }), null);
	assert.deepEqual(hosts, [...CATALOG_HOSTS], 'each store searched once, in order');
	assert.equal(requests.length, CATALOG_HOSTS.length);
});

test('a "Part 1 of 2" title is searched again by name and matched by part number', async () => {
	const part1 = product('B0PART0001', 'Morning Star (Part 1 of 2) (Dramatized Adaptation)', 'Pierce Brown', 586);
	const part2 = product('B0PART0002', 'Morning Star (Part 2 of 2) (Dramatized Adaptation)', 'Pierce Brown', 629);
	const whole = product('B0WHOLE001', 'Morning Star', 'Pierce Brown', 1400);
	const { fetchFn, requests } = stubAudible((params) =>
		params.get('title') === 'Morning Star' ? products(whole, part2, part1) : products()
	);
	const lookup = createAudibleLookup(fetchFn);

	const match = await lookup({ title: 'Morning Star, Part 1 of 2', author: 'Pierce Brown' });

	assert.equal(match?.asin, part1.asin, 'neither the whole book nor the other part');
	assert.deepEqual(
		requests.map((params) => params.get('title')),
		['Morning Star, Part 1 of 2', 'Morning Star']
	);
	assert.equal(requests[1].get('num_results'), '25');
});

test('"Volume 3" matches Audible\'s "Vol. 3", never another volume', async () => {
	const name = 'The Unselected Journals of Emma M. Lion';
	const volumes = [1, 2, 3, 4].map((n) =>
		product(`B0VOLUME0${n}`, n % 2 ? `${name}: Vol. ${n}` : `${name} Vol. ${n}`, 'Beth Brower', 100 * n)
	);
	const { fetchFn } = stubAudible((params) => (params.get('title') === name ? products(...volumes) : products()));
	const lookup = createAudibleLookup(fetchFn);

	assert.equal((await lookup({ title: `${name}, Volume 3`, author: 'Beth Brower' }))?.asin, 'B0VOLUME03');
	assert.equal((await lookup({ title: `${name}, Volume 4`, author: 'Beth Brower' }))?.asin, 'B0VOLUME04');
	assert.equal(await lookup({ title: `${name}, Volume 8`, author: 'Beth Brower' }), null);
});

test('a book missing from the US store is found in the UK or Australian store', async () => {
	const ukEdition = product('B07BGZV7B7', 'The Lost Flowers of Alice Hart', 'Holly Ringland', 821);
	const { fetchFn, hosts } = stubAudible((_params, host) =>
		host === 'api.audible.co.uk' ? products(ukEdition) : products()
	);
	const lookup = createAudibleLookup(fetchFn);

	const match = await lookup({ title: 'The Lost Flowers of Alice Hart', author: 'Holly Ringland' });

	assert.equal(match?.asin, ukEdition.asin);
	assert.deepEqual(hosts, ['api.audible.com', 'api.audible.co.uk'], 'stops at the first store with a match');
});

test('an ASIN is fetched from the first store that sells it', async () => {
	const auEdition = product('B07CMGS56M', 'The Lost Flowers of Alice Hart', 'Holly Ringland', 823);
	const { fetchFn, hosts } = stubAudible((_params, host, path) => {
		assert.equal(path, '/1.0/catalog/products/B07CMGS56M');
		// Stores that don't sell it answer with a bare product
		return Response.json({ product: host === 'api.audible.com.au' ? auEdition : { asin: 'B07CMGS56M' } });
	});

	const match = await lookupAsin('B07CMGS56M', fetchFn);

	assert.equal(match?.runtimeMinutes, 823);
	assert.equal(match?.confidence, 'manual');
	assert.deepEqual(hosts, [...CATALOG_HOSTS]);

	const nowhere = stubAudible(() => Response.json({ product: { asin: 'B000000000' } }));
	assert.equal(await lookupAsin('B000000000', nowhere.fetchFn), null);
});

test('Audible errors surface as AudibleUnavailableError and are not cached', async () => {
	let fail = true;
	const { fetchFn, requests } = stubAudible(() => (fail ? new Response('busy', { status: 503 }) : products(serkisEdition)));
	const lookup = createAudibleLookup(fetchFn);

	await assert.rejects(lookup({ title: 'The Hobbit' }), AudibleUnavailableError);

	fail = false;
	assert.equal((await lookup({ title: 'The Hobbit' }))?.asin, serkisEdition.asin, 'a retry reaches Audible again');
	assert.equal(requests.length, 2);
});

test('network failures surface as AudibleUnavailableError', async () => {
	const lookup = createAudibleLookup((async () => {
		throw new TypeError('fetch failed');
	}) as typeof fetch);

	await assert.rejects(lookup({ title: 'The Hobbit' }), (error: unknown) => {
		assert.ok(error instanceof AudibleUnavailableError);
		assert.match(error.message, /could not be reached/);
		return true;
	});
});
