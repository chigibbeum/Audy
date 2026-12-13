import type { RankedName, WrapBook } from '#lib/schemas/index.ts';

/**
 * Which cover each ranked name shows on a top authors, genres or narrators
 * slide. Every mode is deterministic, so the preview and the downloaded PNG
 * always show the same covers; shuffling again means choosing a new seed.
 *
 * - `first`: the first book borrowed (the default)
 * - `shuffle`: a book picked from the seed, avoiding repeats on the slide where it can
 * - `choose`: the book the user picked for each name
 */
export type CoverMode = 'first' | 'shuffle' | 'choose';

export const COVER_MODES: { mode: CoverMode; label: string }[] = [
	{ mode: 'first', label: 'First borrowed' },
	{ mode: 'shuffle', label: 'Shuffle' },
	{ mode: 'choose', label: 'Choose' }
];

export interface CoverChoice {
	mode: CoverMode;
	/** Drives `shuffle`; any integer */
	seed: number;
	/** For `choose`: index into each name's covers, keyed by name in lower case */
	picks: Readonly<Record<string, number>>;
}

export const DEFAULT_COVER_CHOICE: CoverChoice = { mode: 'first', seed: 0, picks: {} };

/** Key for `picks`: rankings already treat names case-insensitively */
export const pickKey = (name: string) => name.toLowerCase();

/** FNV-1a: a small, stable string hash, so a seed always gives the same picks */
function hash(text: string): number {
	let value = 0x811c9dc5;
	for (let i = 0; i < text.length; i++) {
		value ^= text.charCodeAt(i);
		value = Math.imul(value, 0x01000193);
	}
	return value >>> 0;
}

const sameBook = (a: WrapBook, b: WrapBook) => a.title === b.title && a.author === b.author;

/** The index of the cover a name shows, or -1 when it has none */
export function coverIndexFor(item: RankedName, choice: CoverChoice, taken: readonly WrapBook[] = []): number {
	const count = item.covers.length;
	if (count === 0) return -1;

	switch (choice.mode) {
		case 'first':
			return 0;
		case 'choose': {
			const pick = choice.picks[pickKey(item.name)] ?? 0;
			return Number.isInteger(pick) && pick >= 0 && pick < count ? pick : 0;
		}
		case 'shuffle': {
			// Genres and co-authors share books: step past covers already on the slide
			const start = hash(`${choice.seed}:${pickKey(item.name)}`) % count;
			for (let step = 0; step < count; step++) {
				const index = (start + step) % count;
				if (!taken.some((book) => sameBook(book, item.covers[index]))) return index;
			}
			return start;
		}
	}
}

/** One cover per ranked name, in rank order; names without covers are left out */
export function coversFor(items: readonly RankedName[], choice: CoverChoice): WrapBook[] {
	const covers: WrapBook[] = [];
	for (const item of items) {
		const index = coverIndexFor(item, choice, covers);
		if (index >= 0) covers.push(item.covers[index]);
	}
	return covers;
}
