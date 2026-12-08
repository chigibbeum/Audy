import { z } from 'zod';

/** Book format enum */
export const BookFormatSchema = z.enum(['ebook', 'audiobook', 'magazine']);
export type BookFormat = z.infer<typeof BookFormatSchema>;

/** Completion status enum */
export const CompletionStatusSchema = z.enum([
	'finished',
	'started',
	'dnf',
	'browsed',
	'unread',
	'unknown'
]);
export type CompletionStatus = z.infer<typeof CompletionStatusSchema>;

/** Confidence level for completion inference */
export const CompletionConfidenceSchema = z.enum(['high', 'medium', 'low']);
export type CompletionConfidence = z.infer<typeof CompletionConfidenceSchema>;

/** Source of the completion status */
export const CompletionSourceSchema = z.enum([
	'user',      // Explicitly set by user
	'tags',      // Inferred from tags
	'duration',  // Inferred from borrow duration
	'inferred',  // Combined inference from multiple signals
	'default'    // Default value, not yet determined
]);
export type CompletionSource = z.infer<typeof CompletionSourceSchema>;

/** User-facing listening status of a library book */
export const BookStatusSchema = z.enum([
	'currently_listening',
	'want_to_listen',
	'finished',
	'did_not_finish',
	'paused'
]);
export type BookStatus = z.infer<typeof BookStatusSchema>;

/** A book/item borrowed from Libby */
export const BookSchema = z.object({
	/** Book title */
	title: z.string().min(1, 'Title is required'),

	/** Author name(s) */
	author: z.string().default('Unknown Author'),

	/** Format of the item */
	format: BookFormatSchema.default('ebook'),

	/** Date the item was checked out */
	checkoutDate: z.coerce.date(),

	/** Date the item was returned (if returned) */
	returnDate: z.coerce.date().optional(),

	/** Number of times the loan was renewed */
	renewalCount: z.number().int().nonnegative().optional(),

	/** Number of pages (for ebooks) */
	pages: z.number().int().positive().optional(),

	/** Duration in minutes (for audiobooks) */
	durationMinutes: z.number().positive().optional(),

	/** Listening progress (0-100) for audiobooks */
	listeningProgressPercent: z.number().min(0).max(100).optional(),

	/** Time remaining in minutes for audiobooks */
	timeRemainingMinutes: z.number().min(0).optional(),

	/** Whether the user had completed this book before the current tracking period */
	listenedBefore: z.boolean().optional(),

	/** Total number of completed listens */
	listenCount: z.number().int().positive().optional(),

	/** Number of re-listens (listenCount - 1) */
	relistenCount: z.number().int().nonnegative().optional(),

	/** Narrator names (for audiobooks) */
	narrators: z.array(z.string().min(1)).optional(),

	/** Narration format (e.g., unabridged, abridged) */
	narrationFormat: z.string().optional(),

	/** Genre or category */
	genre: z.string().optional(),

	/** Publisher name */
	publisher: z.string().optional(),

	/** Release year */
	releaseYear: z.number().int().min(1800).max(new Date().getFullYear() + 1).optional(),

	/** ISBN identifier */
	isbn: z.string().optional(),

	/** Audible edition identifier */
	asin: z.string().optional(),

	/** Source-qualified edition identifier, such as a Google volume ID */
	providerEditionId: z.string().optional(),

	/** URL to cover image */
	coverUrl: z.string().url().optional(),

	/** Library the item was borrowed from */
	library: z.string().optional(),

	/** Completion status (finished, started, dnf, etc.) */
	completionStatus: CompletionStatusSchema.optional(),

	/** Confidence level of the completion status inference */
	completionConfidence: CompletionConfidenceSchema.optional(),

	/** Source of the completion status (user, tags, inferred, etc.) */
	completionSource: CompletionSourceSchema.optional()
});

export type Book = z.infer<typeof BookSchema>;

/** Data source types for Libby exports */
export const DataSourceSchema = z.enum(['csv', 'xlsx', 'manual']);
export type DataSource = z.infer<typeof DataSourceSchema>;

/** Raw export data from Libby */
export const LibbyExportSchema = z.object({
	/** Optional anonymous user ID */
	userId: z.string().optional(),

	/** When the data was uploaded */
	uploadDate: z.coerce.date(),

	/** Source format of the export */
	dataSource: DataSourceSchema,

	/** Year of the reading data */
	year: z.number().int().min(2010).max(new Date().getFullYear() + 1),

	/** Array of borrowed books */
	books: z.array(BookSchema)
});

export type LibbyExport = z.infer<typeof LibbyExportSchema>;

/** Result of safe parsing */
export type SafeParseResult<T> =
	| { success: true; data: T }
	| { success: false; error: z.ZodError };

/**
 * Parse and validate a book from raw data
 */
export function parseBook(data: unknown): SafeParseResult<Book> {
	return BookSchema.safeParse(data);
}

/**
 * Parse and validate a Libby export from raw data
 */
export function parseLibbyExport(data: unknown): SafeParseResult<LibbyExport> {
	return LibbyExportSchema.safeParse(data);
}

/**
 * Validate a book and throw on error
 */
export function validateBook(data: unknown): Book {
	return BookSchema.parse(data);
}

/**
 * Validate a Libby export and throw on error
 */
export function validateLibbyExport(data: unknown): LibbyExport {
	return LibbyExportSchema.parse(data);
}
