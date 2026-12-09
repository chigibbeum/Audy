import {
	AudibleProductSchema,
	AudibleSearchResponseSchema,
	type AudibleProduct,
	type AudiobookLookupQuery,
	type AudiobookMetadata
} from '#lib/schemas/index.ts';
import {
	pickBestEdition,
	titlesMatch,
	toAudiobookMetadata
} from '#lib/utils/metadata/editionMatch.ts';

/** Audible's public catalog (US marketplace) */
const CATALOG_URL = 'https://api.audible.com/1.0/catalog/products';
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

async function searchCatalog(
	fetchFn: Fetch,
	params: Record<string, string>
): Promise<AudibleProduct[]> {
	const url = `${CATALOG_URL}?${new URLSearchParams({ ...params, response_groups: RESPONSE_GROUPS })}`;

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

	const body = AudibleSearchResponseSchema.safeParse(await response.json());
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
 *
 * Results, including "no match", are cached in memory per lookup instance.
 *
 * @param fetchFn - injectable for tests; defaults to the global fetch
 */
export function createAudibleLookup(fetchFn: Fetch = fetch) {
	const cache = new Map<string, Promise<AudiobookMetadata | null>>();

	async function lookup(query: AudiobookLookupQuery): Promise<AudiobookMetadata | null> {
		if (query.isbn) {
			const byIsbn = await searchCatalog(fetchFn, {
				keywords: query.isbn.replace(/-/g, ''),
				num_results: '5'
			});
			const exact = byIsbn.find((product) => titlesMatch(query.title, product.title));
			if (exact) return toAudiobookMetadata(exact, 'isbn');
		}

		const byTitle = await searchCatalog(fetchFn, {
			title: query.title,
			...(query.author ? { author: query.author } : {}),
			num_results: '10'
		});
		const best = pickBestEdition(query, byTitle);
		return best ? toAudiobookMetadata(best.product, best.confidence) : null;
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
