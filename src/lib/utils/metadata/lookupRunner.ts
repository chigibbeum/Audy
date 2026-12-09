import {
	AudiobookLookupQuerySchema,
	AudiobookLookupResultSchema,
	type AudiobookLookupQuery,
	type AudiobookMetadata,
	type Book
} from '#lib/schemas/index.ts';

/**
 * Looks up Audible metadata for many books from the browser, through Audy's
 * local `/api/audiobook-metadata` route: a few at a time, with progress,
 * one retry for transient failures, and a way to stop.
 */

export const LOOKUP_ENDPOINT = '/api/audiobook-metadata';
const DEFAULT_CONCURRENCY = 3;
const RETRY_DELAY_MS = 1_000;

/** Lookup outcome per book: metadata, or null when Audible has no matching edition */
export type LookupResults = ReadonlyMap<string, AudiobookMetadata | null>;

/**
 * Identifies a book for lookups, so editions and re-borrows share one result.
 * Same edition → same ISBN; without one, title and author decide.
 */
export function lookupKey(book: Pick<Book, 'title' | 'author' | 'isbn'>): string {
	const isbn = book.isbn?.replace(/[^0-9X]/gi, '');
	return isbn ? `isbn:${isbn}` : `title:${book.title.trim().toLowerCase()}|${book.author.trim().toLowerCase()}`;
}

/** The query sent for a book: only title, author, ISBN and publisher, trimmed to valid values */
export function toLookupQuery(book: Book): AudiobookLookupQuery | null {
	const author = /^unknown author$/i.test(book.author.trim()) ? undefined : book.author.slice(0, 300);
	const candidate = {
		title: book.title.slice(0, 300),
		...(author ? { author } : {}),
		...(book.isbn && /^[0-9X-]{10,17}$/i.test(book.isbn.trim()) ? { isbn: book.isbn.trim() } : {}),
		...(book.publisher ? { publisher: book.publisher.slice(0, 200) } : {})
	};
	const query = AudiobookLookupQuerySchema.safeParse(candidate);
	return query.success ? query.data : null;
}

/** Only audiobooks have an Audible edition worth matching */
export const needsLookup = (book: Book) => book.format === 'audiobook';

export interface LookupProgress {
	done: number;
	total: number;
	matched: number;
	unmatched: number;
	failed: number;
}

export interface LookupOptions {
	/** Injectable for tests; defaults to the global fetch */
	fetchFn?: typeof fetch;
	/** Requests in flight at once */
	concurrency?: number;
	/** Aborting stops new lookups and cancels the ones in flight */
	signal?: AbortSignal;
	/** Keys already looked up; those books are skipped */
	skip?: ReadonlySet<string>;
	/** Called as each book finishes, before `onProgress` */
	onResult?: (key: string, match: AudiobookMetadata | null) => void;
	onProgress?: (progress: LookupProgress) => void;
	/** Wait before the one retry; tests pass 0 */
	retryDelayMs?: number;
}

/** A failed request: `retry` says whether trying again could help */
class LookupFailure extends Error {
	readonly retry: boolean;

	constructor(message: string, retry: boolean) {
		super(message);
		this.retry = retry;
	}
}

async function fetchOne(
	fetchFn: typeof fetch,
	query: AudiobookLookupQuery,
	signal?: AbortSignal
): Promise<AudiobookMetadata | null> {
	const params = new URLSearchParams(
		Object.entries(query).filter((entry): entry is [string, string] => typeof entry[1] === 'string')
	);

	let response: Response;
	try {
		response = await fetchFn(`${LOOKUP_ENDPOINT}?${params}`, { signal });
	} catch (error) {
		if (signal?.aborted) throw error;
		throw new LookupFailure('network error', true);
	}

	if (!response.ok) {
		// 502: Audible was unavailable; 4xx: this query will never work
		throw new LookupFailure(`HTTP ${response.status}`, response.status >= 500);
	}
	const body = AudiobookLookupResultSchema.safeParse(await response.json());
	if (!body.success) throw new LookupFailure('unexpected response', false);
	return body.data.match;
}

const pause = (ms: number, signal?: AbortSignal) =>
	new Promise<void>((resolve) => {
		const timer = setTimeout(resolve, ms);
		signal?.addEventListener('abort', () => {
			clearTimeout(timer);
			resolve();
		});
	});

/**
 * Looks up every audiobook in `books` that isn't in `options.skip`.
 *
 * Books sharing a `lookupKey` are looked up once. Failed lookups are not
 * reported through `onResult`, so a later run retries them.
 *
 * @returns final progress; `failed` counts books whose lookup failed twice
 */
export async function runLookups(books: Book[], options: LookupOptions = {}): Promise<LookupProgress> {
	const {
		fetchFn = fetch,
		concurrency = DEFAULT_CONCURRENCY,
		signal,
		skip = new Set<string>(),
		onResult,
		onProgress,
		retryDelayMs = RETRY_DELAY_MS
	} = options;

	const queue = new Map<string, AudiobookLookupQuery>();
	for (const book of books) {
		const key = lookupKey(book);
		if (!needsLookup(book) || skip.has(key) || queue.has(key)) continue;
		const query = toLookupQuery(book);
		if (query) queue.set(key, query);
	}

	const progress: LookupProgress = { done: 0, total: queue.size, matched: 0, unmatched: 0, failed: 0 };
	onProgress?.({ ...progress });
	const pending = [...queue];

	async function worker() {
		while (pending.length > 0 && !signal?.aborted) {
			const [key, query] = pending.shift()!;
			let outcome: { match: AudiobookMetadata | null } | null = null;

			for (let attempt = 1; attempt <= 2 && !outcome && !signal?.aborted; attempt++) {
				try {
					outcome = { match: await fetchOne(fetchFn, query, signal) };
				} catch (error) {
					if (signal?.aborted || !(error instanceof LookupFailure) || !error.retry) break;
					if (attempt === 1) await pause(retryDelayMs, signal);
				}
			}
			if (signal?.aborted) return;

			progress.done += 1;
			if (outcome) {
				progress[outcome.match ? 'matched' : 'unmatched'] += 1;
				onResult?.(key, outcome.match);
			} else {
				progress.failed += 1;
			}
			onProgress?.({ ...progress });
		}
	}

	await Promise.all(Array.from({ length: Math.min(concurrency, pending.length) }, worker));
	return { ...progress };
}
