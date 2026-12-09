import { derived, get, writable } from 'svelte/store';

import type { AudiobookMetadata, Book, DataSource, WrapStats } from '#lib/schemas/index.ts';
import {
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
 * Audible lookup. Nothing persists between visits.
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
}

const initialState: WrapState = {
	status: 'empty',
	fileName: null,
	dataSource: null,
	books: [],
	warnings: [],
	errors: [],
	years: [],
	year: null,
	lookup: { status: 'idle', progress: null, results: new Map() }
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
}

export function createWrapStore(options: WrapStoreOptions = {}) {
	const store = writable<WrapState>(initialState);
	const { subscribe, update, set } = store;
	let controller: AbortController | null = null;
	/** Bumped per import, so a slow earlier file can't overwrite a later one */
	let importId = 0;

	function stopRunning() {
		controller?.abort();
		controller = null;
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
				fetchFn: options.fetchFn,
				signal: run.signal,
				retryDelayMs: options.retryDelayMs,
				skip: new Set(state.lookup.results.keys()),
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
					metadataFor: (book) => $s.lookup.results.get(lookupKey(book)) ?? null
				})
	);
}

/** The selected year's audiobooks that were looked up and had no Audible match */
export function deriveUnmatchedBooks(wrap: WrapStore) {
	return derived(wrap, ($s): Book[] => {
		if ($s.year === null) return [];
		const seen = new Set<string>();
		return booksIn($s.books, $s.year).filter((book) => {
			const key = lookupKey(book);
			if (!needsLookup(book) || seen.has(key) || $s.lookup.results.get(key) !== null) return false;
			seen.add(key);
			return true;
		});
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
		const resolved = [...keys].filter((key) => $s.lookup.results.has(key)).length;
		return { candidates: keys.size, resolved };
	});
}

export const wrapStore = createWrapStore();
export const wrapStats = deriveWrapStats(wrapStore);
export const unmatchedBooks = deriveUnmatchedBooks(wrapStore);
export const lookupScope = deriveLookupScope(wrapStore);
