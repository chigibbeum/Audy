import { z } from 'zod';

/**
 * Audiobook metadata that Libby exports lack: length, narrators and genres.
 * Looked up on Audible's public catalog through Audy's local server route
 * (`/api/audiobook-metadata`), because Audible blocks direct browser requests.
 */

// ── Audible catalog response (upstream, untrusted) ──────────────────────────

const AudibleNameSchema = z.object({ name: z.string() });

/** The subset of an Audible catalog product that Audy reads */
export const AudibleProductSchema = z.object({
	asin: z.string().min(1),
	title: z.string(),
	authors: z.array(AudibleNameSchema).default([]),
	narrators: z.array(AudibleNameSchema).default([]),
	publisher_name: z.string().optional(),
	runtime_length_min: z.number().nonnegative().optional(),
	/** "unabridged", "abridged", ... */
	format_type: z.string().optional(),
	language: z.string().optional(),
	/** Image URLs keyed by size, e.g. { "500": "https://..." } */
	product_images: z.record(z.string(), z.string()).optional(),
	/** Genre paths, broadest first, e.g. Science Fiction & Fantasy > Fantasy */
	category_ladders: z
		.array(z.object({ ladder: z.array(z.object({ name: z.string() })) }))
		.optional()
});
export type AudibleProduct = z.infer<typeof AudibleProductSchema>;

export const AudibleSearchResponseSchema = z.object({
	products: z.array(z.unknown()).default([])
});

/** One product fetched by ASIN; a store that doesn't sell it returns a bare `{ asin }` and fails here */
export const AudibleProductResponseSchema = z.object({
	product: AudibleProductSchema
});

// ── Lookup request and result (Audy's own API) ──────────────────────────────

const queryText = (max: number) => z.string().trim().min(1).max(max);

/** What the browser sends to `/api/audiobook-metadata` */
export const AudiobookLookupQuerySchema = z.object({
	title: queryText(300),
	author: queryText(300).optional(),
	/** The Libby edition's ISBN: finds the exact edition when Audible has it */
	isbn: z
		.string()
		.trim()
		.regex(/^[0-9X-]{10,17}$/i, 'ISBN must be 10 or 13 digits')
		.optional(),
	/** The Libby edition's publisher: breaks ties between editions */
	publisher: queryText(200).optional()
});
export type AudiobookLookupQuery = z.infer<typeof AudiobookLookupQuerySchema>;

/**
 * How the match was made, strongest first:
 * - `isbn`: Audible found the exact edition by its ISBN
 * - `publisher`: title, author and publisher agree
 * - `title`: title and author agree; the edition may differ in length or narrator
 * - `manual`: the user filled it in, from an Audible link or by hand
 */
export const MatchConfidenceSchema = z.enum(['isbn', 'publisher', 'title', 'manual']);
export type MatchConfidence = z.infer<typeof MatchConfidenceSchema>;

/** Normalized metadata for one audiobook */
export const AudiobookMetadataSchema = z.object({
	/** Null for details typed in by hand */
	asin: z.string().nullable(),
	title: z.string(),
	authors: z.array(z.string()),
	narrators: z.array(z.string()),
	runtimeMinutes: z.number().nonnegative().nullable(),
	/** Genre paths, broadest first; a book can sit in several */
	genres: z.array(z.array(z.string())),
	coverUrl: z.string().url().nullable(),
	publisher: z.string().nullable(),
	abridged: z.boolean(),
	confidence: MatchConfidenceSchema
});
export type AudiobookMetadata = z.infer<typeof AudiobookMetadataSchema>;

/** `/api/audiobook-metadata?asin=…`: one product the user picked on Audible */
export const AsinLookupQuerySchema = z.object({
	asin: z
		.string()
		.trim()
		.toUpperCase()
		.regex(/^[A-Z0-9]{10}$/, 'ASIN must be 10 letters and digits')
});
export type AsinLookupQuery = z.infer<typeof AsinLookupQuerySchema>;

/** Response from `/api/audiobook-metadata`; `match` is null when nothing fit */
export const AudiobookLookupResultSchema = z.object({
	match: AudiobookMetadataSchema.nullable()
});
export type AudiobookLookupResult = z.infer<typeof AudiobookLookupResultSchema>;
