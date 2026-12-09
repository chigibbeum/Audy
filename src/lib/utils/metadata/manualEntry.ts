import { z } from 'zod';

import {
	AudiobookMetadataSchema,
	type AudiobookMetadata,
	type Book
} from '#lib/schemas/index.ts';

/**
 * Filling in details for books Audible didn't match: from an Audible link
 * the user found themselves, or typed in by hand.
 */

const ASIN = /^[A-Z0-9]{10}$/;

/**
 * Finds the ASIN in what the user pasted: a bare ASIN ("B07CMGS56M") or an
 * Audible product link ("https://www.audible.com.au/pd/Title-Audiobook/B07CMGS56M?…").
 *
 * @returns the ASIN in upper case, or null if there isn't one
 */
export function parseAsin(input: string): string | null {
	const text = input.trim();
	if (ASIN.test(text.toUpperCase())) return text.toUpperCase();

	let url: URL;
	try {
		url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
	} catch {
		return null;
	}
	if (!/(^|\.)audible\.|(^|\.)amazon\./i.test(url.hostname)) return null;

	const fromQuery = url.searchParams.get('asin')?.toUpperCase();
	if (fromQuery && ASIN.test(fromQuery)) return fromQuery;

	// The ASIN is the last path segment that looks like one: /pd/Title-Audiobook/B07CMGS56M
	const segment = url.pathname
		.split('/')
		.map((part) => part.toUpperCase())
		.findLast((part) => ASIN.test(part));
	return segment ?? null;
}

/** What the "enter by hand" form collects; every field is optional but one must be filled */
export interface HandEntry {
	hours: string;
	minutes: string;
	/** Comma-separated */
	narrators: string;
	genre: string;
}

const wholeNumber = (max: number) =>
	z
		.string()
		.trim()
		.transform((value) => (value === '' ? 0 : Number(value)))
		.pipe(z.number().int().min(0).max(max));

const HandEntrySchema = z.object({
	hours: wholeNumber(999),
	minutes: wholeNumber(59),
	narrators: z.string().max(500),
	genre: z.string().trim().max(100)
});

export type HandEntryResult =
	| { ok: true; metadata: AudiobookMetadata }
	| { ok: false; error: string };

/**
 * Turns the hand-entry form into metadata for `book`.
 *
 * Length is hours plus minutes (blank counts as 0); a length of 0 means
 * "unknown". Narrators are split on commas. At least one field must hold
 * something, so an empty form can't hide a book from the "not found" list.
 */
export function metadataFromHandEntry(book: Pick<Book, 'title' | 'author'>, entry: HandEntry): HandEntryResult {
	const parsed = HandEntrySchema.safeParse(entry);
	if (!parsed.success) {
		const field = parsed.error.issues[0]?.path[0];
		return {
			ok: false,
			error:
				field === 'minutes'
					? 'Minutes must be a whole number from 0 to 59.'
					: field === 'hours'
						? 'Hours must be a whole number from 0 to 999.'
						: 'Check the narrator and genre fields.'
		};
	}

	const { hours, minutes, genre } = parsed.data;
	const runtime = hours * 60 + minutes;
	const narrators = parsed.data.narrators
		.split(',')
		.map((name) => name.trim().replace(/\s+/g, ' '))
		.filter(Boolean);

	if (runtime === 0 && narrators.length === 0 && genre === '') {
		return { ok: false, error: 'Fill in at least a length, a narrator or a genre.' };
	}

	return {
		ok: true,
		metadata: AudiobookMetadataSchema.parse({
			asin: null,
			title: book.title,
			authors: [book.author],
			narrators,
			runtimeMinutes: runtime > 0 ? runtime : null,
			genres: genre ? [[genre]] : [],
			coverUrl: null,
			publisher: null,
			abridged: false,
			confidence: 'manual'
		})
	};
}

/** localStorage key for details the user filled in; versioned so a format change can start fresh */
export const MANUAL_STORAGE_KEY = 'audy.manualMetadata.v1';

const SavedManualSchema = z.record(z.string(), AudiobookMetadataSchema);

/** Reads saved manual details, dropping anything unreadable */
export function loadManual(storage: Pick<Storage, 'getItem'> | null): Map<string, AudiobookMetadata> {
	if (!storage) return new Map();
	try {
		const raw = storage.getItem(MANUAL_STORAGE_KEY);
		if (!raw) return new Map();
		const saved = SavedManualSchema.safeParse(JSON.parse(raw));
		return saved.success ? new Map(Object.entries(saved.data)) : new Map();
	} catch {
		return new Map();
	}
}

/** Saves manual details; storage that is full or blocked is ignored (details last until reload) */
export function saveManual(
	storage: Pick<Storage, 'setItem' | 'removeItem'> | null,
	manual: ReadonlyMap<string, AudiobookMetadata>
): void {
	if (!storage) return;
	try {
		if (manual.size === 0) storage.removeItem(MANUAL_STORAGE_KEY);
		else storage.setItem(MANUAL_STORAGE_KEY, JSON.stringify(Object.fromEntries(manual)));
	} catch {
		// Private mode or quota: keep working in memory
	}
}
