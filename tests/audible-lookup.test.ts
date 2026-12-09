import assert from 'node:assert/strict';
import test from 'node:test';

import { AudibleUnavailableError, createAudibleLookup } from '#lib/server/audibleLookup.ts';
import { hobbitSearch, inglisEdition, serkisEdition } from './fixtures/audible-products.ts';

/** A stand-in for Audible: answers by query parameter and records each request */
function stubAudible(respond: (params: URLSearchParams) => Response | Promise<Response>) {
	const requests: URLSearchParams[] = [];
	const fetchFn = (async (input: string | URL | Request) => {
		const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
		assert.equal(url.origin + url.pathname, 'https://api.audible.com/1.0/catalog/products');
		requests.push(url.searchParams);
		return respond(url.searchParams);
	}) as typeof fetch;
	return { fetchFn, requests };
}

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
	const { fetchFn, requests } = stubAudible(() => products());
	const lookup = createAudibleLookup(fetchFn);

	assert.equal(await lookup({ title: 'Nothing Here' }), null);
	assert.equal(await lookup({ title: 'Nothing Here' }), null);
	assert.equal(requests.length, 1);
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
