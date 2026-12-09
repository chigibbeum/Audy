import { derived, get, writable } from 'svelte/store';

import {
	AudiobookLookupResultSchema,
	type AudiobookMetadata,
	type Book,
	type DataSource,
	type WrapStats
} from '#lib/schemas/index.ts';
import {
	loadManual,
	metadataFromHandEntry,
	parseAsin,
	saveManual,
	type HandEntry
} from '#lib/utils/metadata/manualEntry.ts';
import {
	LOOKUP_ENDPOINT,
	lookupKey,
	needsLookup,
	runLookups,
	type LookupProgress
} from '#lib/utils/metadata/lookupRunner.ts';
import { processFile } from '#lib/utils/processors/dataPipeline.ts';
import {
	calculateWrap,
	wrapYears,
	type WrapInputBook
} from '#lib/utils/processors/wrapCalculator.ts';

/**
 * The import flow: one Libby export, the chosen year, and the optional
 * Audible lookup. Only details the user fills in by hand persist between
 * visits (in localStorage, keyed by `lookupKey`); the export itself never does.
 */

export type ImportStatus = 'empty' | 'loading' | 'ready' | 'error';

/**
 * - `idle`: not started (the user hasn't opted in)
 * - `running` / `stopped` / `done`: the latest run's state
 * - `unavailable`: every lookup in the latest run failed (Audible down or offline)
 */
export type LookupStatus = 'idle' | 'running' | 'stopped' | 'done' | 'unavailable';

interface WrapState {
	status: ImportStatus;
	fileName: string | null;
	dataSource: DataSource | null;
	books: WrapInputBook[];
	warnings: string[];
	errors: string[];
	/** Years with at least one borrow, newest first */
	years: number[];
	year: number | null;
	lookup: {
		status: LookupStatus;
		progress: LookupProgress | null;
		/** By lookup key: metadata, or null for "no matching edition" */
		results: ReadonlyMap<string, AudiobookMetadata | null>;
	};
	/** By lookup key: details the user filled in for books Audible didn't match; these win over `results` */
	manual: ReadonlyMap<string, AudiobookMetadata>;
}

/**
 * Outcome of filling a book in from an Audible link:
 * - `invalid`: no ASIN in what was pasted
 * - `not-found`: no Audible store sells that ASIN
 * - `unavailable`: Audible or the lookup route couldn't be reached
 */
export type FillOutcome = 'ok' | 'invalid' | 'not-found' | 'unavailable';

const initialState: WrapState = {
	status: 'empty',
	fileName: null,
	dataSource: null,
	books: [],
	warnings: [],
	errors: [],
	years: [],
	year: null,
	lookup: { status: 'idle', progress: null, results: new Map() },
	manual: new Map()
};

/** Books borrowed at least once in `year` */
function booksIn(books: WrapInputBook[], year: number): WrapInputBook[] {
	return books.filter((book) =>
		(book.borrowDates?.length ? book.borrowDates : [book.checkoutDate]).some((date) => date.getFullYear() === year)
	);
}

export interface WrapStoreOptions {
	/** Injectable for tests; defaults to the global fetch */
	fetchFn?: typeof fetch;
	/** Injectable clock for the "year so far" rule; defaults to now */
	now?: () => Date;
	retryDelayMs?: number;
	/** Where manual details are saved; defaults to localStorage in the browser, null to keep them in memory */
	storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
}

export function createWrapStore(options: WrapStoreOptions = {}) {
	const storage =
		options.storage !== undefined ? options.storage : typeof localStorage === 'undefined' ? null : localStorage;
	const store = writable<WrapState>({ ...initialState, manual: loadManual(storage) });
	const { subscribe, update } = store;
	/** Replaces the state, keeping the user's manual details: they outlive imports */
	const set = (next: WrapState) => update((s) => ({ ...next, manual: s.manual }));
	const fetchFn = options.fetchFn ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
	let controller: AbortController | null = null;
	/** Bumped per import, so a slow earlier file can't overwrite a later one */
	let importId = 0;

	function stopRunning() {
		controller?.abort();
		controller = null;
	}

	function setManual(key: string, metadata: AudiobookMetadata) {
		update((s) => {
			const manual = new Map(s.manual).set(key, metadata);
			saveManual(storage, manual);
			return { ...s, manual };
		});
	}

	return {
		subscribe,

		/** Parses a Libby export and selects its most recent year */
		async importFile(file: File): Promise<void> {
			stopRunning();
			const id = ++importId;
			set({ ...initialState, status: 'loading', fileName: file.name });

			const result = await processFile(file);
			if (id !== importId) return;
			const data = result.data?.export;
			if (!result.success || !data) {
				update((s) => ({ ...s, status: 'error', errors: result.errors, warnings: result.warnings }));
				return;
			}

			// Timeline parsers attach every borrow date to each book; plain Books fall back to checkoutDate
			const books: WrapInputBook[] = data.books;
			const years = wrapYears(books);
			update((s) => ({
				...s,
				status: books.length > 0 ? 'ready' : 'error',
				errors: books.length > 0 ? [] : ['No loans found in this export.'],
				dataSource: data.dataSource,
				books,
				warnings: result.warnings,
				years,
				year: years[0] ?? null
			}));
		},

		/** Shows the given year; lookup results are kept, a finished run's status is cleared */
		setYear(year: number) {
			update((s) => {
				if (!s.years.includes(year) || s.year === year) return s;
				const lookup = s.lookup.status === 'running' ? s.lookup : { ...s.lookup, status: 'idle' as const, progress: null };
				return { ...s, year, lookup };
			});
		},

		/** A readable error for a file rejected before parsing */
		fail(message: string) {
			stopRunning();
			importId += 1;
			set({ ...initialState, status: 'error', errors: [message] });
		},

		/**
		 * Looks up the selected year's audiobooks on Audible. Books already
		 * looked up are skipped, so running again retries only failures and
		 * books from newly selected years.
		 */
		async startLookup(): Promise<void> {
			const state = get(store);
			if (state.year === null || state.lookup.status === 'running') return;

			stopRunning();
			const run = new AbortController();
			controller = run;
			update((s) => ({ ...s, lookup: { ...s.lookup, status: 'running', progress: null } }));

			const progress = await runLookups(booksIn(state.books, state.year), {
				fetchFn,
				signal: run.signal,
				retryDelayMs: options.retryDelayMs,
				// Books already looked up, or filled in by hand, aren't sent again
				skip: new Set([...state.lookup.results.keys(), ...state.manual.keys()]),
				// After a stop, reset or new import, late answers must not touch the state
				onResult: (key, match) => {
					if (run.signal.aborted) return;
					update((s) => ({
						...s,
						lookup: { ...s.lookup, results: new Map(s.lookup.results).set(key, match) }
					}));
				},
				onProgress: (latest) => {
					if (run.signal.aborted) return;
					update((s) => ({ ...s, lookup: { ...s.lookup, progress: latest } }));
				}
			});

			// Stopped, reset or replaced: whoever aborted has already set the state
			if (run.signal.aborted) return;
			controller = null;
			const status: LookupStatus =
				progress.total > 0 && progress.failed === progress.total ? 'unavailable' : 'done';
			update((s) => ({ ...s, lookup: { ...s.lookup, status, progress } }));
		},

		/** Stops a running lookup; results so far are kept */
		stopLookup() {
			if (!controller) return;
			stopRunning();
			update((s) => ({ ...s, lookup: { ...s.lookup, status: 'stopped' } }));
		},

		/**
		 * Fills in a book from an Audible link or ASIN the user found
		 * themselves. Only the ASIN is sent, to Audy's lookup route.
		 */
		async fillFromAudible(key: string, input: string): Promise<FillOutcome> {
			const asin = parseAsin(input);
			if (!asin) return 'invalid';

			let match: AudiobookMetadata | null;
			try {
				const response = await fetchFn(`${LOOKUP_ENDPOINT}?${new URLSearchParams({ asin })}`);
				if (!response.ok) return response.status === 400 ? 'invalid' : 'unavailable';
				const body = AudiobookLookupResultSchema.safeParse(await response.json());
				if (!body.success) return 'unavailable';
				match = body.data.match;
			} catch {
				return 'unavailable';
			}
			if (!match) return 'not-found';

			setManual(key, { ...match, confidence: 'manual' });
			return 'ok';
		},

		/** Fills in a book's length, narrators and genre by hand; returns an error message, or null when saved */
		fillByHand(key: string, book: Pick<Book, 'title' | 'author'>, entry: HandEntry): string | null {
			const result = metadataFromHandEntry(book, entry);
			if (!result.ok) return result.error;
			setManual(key, result.metadata);
			return null;
		},

		/** Removes details the user filled in for a book */
		clearManual(key: string) {
			update((s) => {
				if (!s.manual.has(key)) return s;
				const manual = new Map(s.manual);
				manual.delete(key);
				saveManual(storage, manual);
				return { ...s, manual };
			});
		},

		/** Clears everything for a new import */
		reset() {
			stopRunning();
			importId += 1;
			set(initialState);
		},

		/** Clock for the "year so far" rule */
		now: options.now ?? (() => new Date())
	};
}

export type WrapStore = ReturnType<typeof createWrapStore>;

/** Year stats for a store's current state, with looked-up metadata applied */
export function deriveWrapStats(wrap: WrapStore) {
	return derived(wrap, ($s): WrapStats | null =>
		$s.year === null
			? null
			: calculateWrap($s.books, $s.year, {
					asOf: wrap.now(),
					metadataFor: (book) => {
						const key = lookupKey(book);
						return $s.manual.get(key) ?? $s.lookup.results.get(key) ?? null;
					}
				})
	);
}

/** A book Audible didn't match, with any details the user filled in */
export interface UnmatchedBook {
	key: string;
	book: Book;
	manual: AudiobookMetadata | null;
}

/**
 * The selected year's audiobooks that Audible didn't match, plus any with
 * details filled in by hand (those aren't looked up again, but stay listed so
 * their details can be changed or removed)
 */
export function deriveUnmatchedBooks(wrap: WrapStore) {
	return derived(wrap, ($s): UnmatchedBook[] => {
		if ($s.year === null) return [];
		const unmatched = new Map<string, UnmatchedBook>();
		for (const book of booksIn($s.books, $s.year)) {
			const key = lookupKey(book);
			const notFound = $s.lookup.results.get(key) === null;
			if (!needsLookup(book) || unmatched.has(key) || !(notFound || $s.manual.has(key))) continue;
			unmatched.set(key, { key, book, manual: $s.manual.get(key) ?? null });
		}
		return [...unmatched.values()];
	});
}

/** The selected year's distinct audiobooks, and how many already have a lookup result */
export interface LookupScope {
	candidates: number;
	resolved: number;
}

export function deriveLookupScope(wrap: WrapStore) {
	return derived(wrap, ($s): LookupScope => {
		if ($s.year === null) return { candidates: 0, resolved: 0 };
		const keys = new Set(booksIn($s.books, $s.year).filter(needsLookup).map(lookupKey));
		const resolved = [...keys].filter((key) => $s.lookup.results.has(key) || $s.manual.has(key)).length;
		return { candidates: keys.size, resolved };
	});
}

export const wrapStore = createWrapStore();
export const wrapStats = deriveWrapStats(wrapStore);
export const unmatchedBooks = deriveUnmatchedBooks(wrapStore);
export const lookupScope = deriveLookupScope(wrapStore);
