import {
	AudibleProductResponseSchema,
	AudibleProductSchema,
	AudibleSearchResponseSchema,
	type AudibleProduct,
	type AudiobookLookupQuery,
	type AudiobookMetadata
} from '#lib/schemas/index.ts';
import {
	parseTitle,
	pickBestEdition,
	titlesMatch,
	toAudiobookMetadata
} from '#lib/utils/metadata/editionMatch.ts';

/**
 * Audible's public catalogs, searched in order: US first, then UK and
 * Australia, which carry English editions the US store lacks (e.g. books
 * published only in Australia). Each store has its own ASINs.
 */
export const CATALOG_HOSTS = ['api.audible.com', 'api.audible.co.uk', 'api.audible.com.au'] as const;
const catalogUrl = (host: string) => `https://${host}/1.0/catalog/products`;
const RESPONSE_GROUPS = 'contributors,product_attrs,product_desc,media,category_ladders';
const REQUEST_TIMEOUT_MS = 10_000;
const MAX_CACHE_ENTRIES = 1_000;

/** Audible could not be reached or answered with an error */
export class AudibleUnavailableError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'AudibleUnavailableError';
	}
}

type Fetch = typeof fetch;

async function getJson(fetchFn: Fetch, url: string): Promise<unknown> {
	let response: Response;
	try {
		response = await fetchFn(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
	} catch (error) {
		const reason = error instanceof Error ? error.message : String(error);
		throw new AudibleUnavailableError(`Audible could not be reached (${reason})`);
	}
	if (!response.ok) {
		throw new AudibleUnavailableError(`Audible answered with HTTP ${response.status}`);
	}
	try {
		return await response.json();
	} catch {
		throw new AudibleUnavailableError('Audible returned an unexpected response');
	}
}

async function searchCatalog(
	fetchFn: Fetch,
	host: string,
	params: Record<string, string>
): Promise<AudibleProduct[]> {
	const url = `${catalogUrl(host)}?${new URLSearchParams({ ...params, response_groups: RESPONSE_GROUPS })}`;
	const body = AudibleSearchResponseSchema.safeParse(await getJson(fetchFn, url));
	if (!body.success) {
		throw new AudibleUnavailableError('Audible returned an unexpected response');
	}

	// Skip individual products that don't fit the expected shape
	return body.data.products.flatMap((raw) => {
		const product = AudibleProductSchema.safeParse(raw);
		return product.success ? [product.data] : [];
	});
}

/**
 * Creates an audiobook metadata lookup backed by Audible's catalog.
 *
 * Strategy:
 * 1. With an ISBN, search for it: Audible finds the exact edition when it
 *    carries that ISBN (confidence `isbn`). A hit must also share the title,
 *    guarding against an ISBN that points somewhere unexpected.
 * 2. Otherwise, or if that finds nothing, search by title and author and let
 *    `pickBestEdition` choose (confidence `publisher` or `title`).
 * 3. A title with a part or volume number ("Morning Star, Part 1 of 2",
 *    "…, Volume 3") often finds nothing as written, because Audible spells
 *    those differently. Search again by the name alone and let
 *    `pickBestEdition` pick the edition whose number agrees.
 *
 * Each step runs on the US store, then UK, then Australia, stopping at the
 * first match. Results, including "no match", are cached in memory per
 * lookup instance.
 *
 * @param fetchFn - injectable for tests; defaults to the global fetch
 */
export function createAudibleLookup(fetchFn: Fetch = fetch) {
	const cache = new Map<string, Promise<AudiobookMetadata | null>>();

	async function lookupIn(host: string, query: AudiobookLookupQuery): Promise<AudiobookMetadata | null> {
		if (query.isbn) {
			const byIsbn = await searchCatalog(fetchFn, host, {
				keywords: query.isbn.replace(/-/g, ''),
				num_results: '5'
			});
			const exact = byIsbn.find((product) => titlesMatch(query.title, product.title));
			if (exact) return toAudiobookMetadata(exact, 'isbn');
		}

		const author: Record<string, string> = query.author ? { author: query.author } : {};
		const byTitle = await searchCatalog(fetchFn, host, { title: query.title, ...author, num_results: '10' });
		const best = pickBestEdition(query, byTitle);
		if (best) return toAudiobookMetadata(best.product, best.confidence);

		const { name, part, volume } = parseTitle(query.title);
		if (part === null && volume === null) return null;
		// Every part or volume of a series can come back, so ask for more
		const byName = await searchCatalog(fetchFn, host, { title: name, ...author, num_results: '25' });
		const fromName = pickBestEdition(query, byName);
		return fromName ? toAudiobookMetadata(fromName.product, fromName.confidence) : null;
	}

	async function lookup(query: AudiobookLookupQuery): Promise<AudiobookMetadata | null> {
		for (const host of CATALOG_HOSTS) {
			const match = await lookupIn(host, query);
			if (match) return match;
		}
		return null;
	}

	return function cachedLookup(query: AudiobookLookupQuery): Promise<AudiobookMetadata | null> {
		const key = JSON.stringify([query.title, query.author, query.isbn, query.publisher]);
		const cached = cache.get(key);
		if (cached) return cached;

		const pending = lookup(query);
		cache.set(key, pending);
		// Don't remember failures: a later retry may succeed
		pending.catch(() => cache.delete(key));

		if (cache.size > MAX_CACHE_ENTRIES) {
			cache.delete(cache.keys().next().value!);
		}
		return pending;
	};
}

/**
 * Fetches one product by ASIN, for a book the user picked on Audible
 * themselves. ASINs are per store, so each store is tried in turn; a store
 * that doesn't sell the product answers with a bare `{ asin }`, which fails
 * validation and counts as "not here".
 *
 * @returns the product's metadata (confidence `manual`), or null if no store has it
 */
export async function lookupAsin(asin: string, fetchFn: Fetch = fetch): Promise<AudiobookMetadata | null> {
	for (const host of CATALOG_HOSTS) {
		const url = `${catalogUrl(host)}/${encodeURIComponent(asin)}?${new URLSearchParams({ response_groups: RESPONSE_GROUPS })}`;
		const body = AudibleProductResponseSchema.safeParse(await getJson(fetchFn, url));
		if (body.success) return toAudiobookMetadata(body.data.product, 'manual');
	}
	return null;
}
