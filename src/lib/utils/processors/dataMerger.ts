import type { Book } from '#lib/schemas/index.ts';
import type { TaggedBook } from '#lib/utils/parsers/tagParser.ts';
import type { TimelineBook } from '#lib/utils/parsers/timelineParser.ts';

/** Data source types */
export type DataSource = 'libby-timeline' | 'libby-tag' | 'csv' | 'merged';

/** A merged book combining data from multiple sources */
export interface MergedBook extends Book {
	/** Tags associated with this book */
	tags: string[];
	/** Sources this book data came from */
	dataSources: DataSource[];
	/** Timeline activity type if from timeline */
	activityType?: 'borrow' | 'return' | 'renewal' | 'hold' | 'unknown';
	/** Inferred completion status based on tags or duration */
	inferredStatus?: 'finished' | 'started' | 'dnf' | 'browsed' | 'unknown';
	/** Confidence level of the inferred status */
	statusConfidence?: 'high' | 'medium' | 'low';
	/** Whether there was a conflict during merge */
	hadConflict?: boolean;
	/** Original data from each source for conflict resolution */
	sourceData?: {
		timeline?: TimelineBook;
		tags?: TaggedBook;
	};
}

/** Result of a merge operation */
export interface MergeResult {
	success: boolean;
	books: MergedBook[];
	/** Statistics about the merge */
	stats: {
		totalBooks: number;
		fromTimelineOnly: number;
		fromTagsOnly: number;
		merged: number;
		conflicts: number;
	};
	/** Warnings encountered during merge */
	warnings: string[];
}

/** Options for the merge operation */
export interface MergeOptions {
	/** How to handle date conflicts */
	dateConflictStrategy: 'prefer-timeline' | 'prefer-tags' | 'prefer-earliest' | 'prefer-latest';
	/** How to handle format conflicts */
	formatConflictStrategy: 'prefer-timeline' | 'prefer-tags';
	/** Whether to include books that only appear in tags export */
	includeTagsOnly: boolean;
	/** Whether to include books that only appear in timeline export */
	includeTimelineOnly: boolean;
	/** Similarity threshold for fuzzy title matching (0-1) */
	titleMatchThreshold: number;
}

/** Default merge options */
export const DEFAULT_MERGE_OPTIONS: MergeOptions = {
	dateConflictStrategy: 'prefer-timeline',
	formatConflictStrategy: 'prefer-timeline',
	includeTagsOnly: true,
	includeTimelineOnly: true,
	titleMatchThreshold: 0.85
};

/**
 * Normalizes a string for comparison (lowercase, trim, remove extra spaces)
 */
function normalizeString(str: string): string {
	return str.toLowerCase().trim().replace(/\s+/g, ' ');
}

/**
 * Creates a key for matching books between sources
 */
function createMatchKey(title: string, author: string): string {
	return `${normalizeString(title)}|${normalizeString(author)}`;
}

/**
 * Calculates simple string similarity (Jaccard-like)
 */
function calculateSimilarity(str1: string, str2: string): number {
	const s1 = normalizeString(str1);
	const s2 = normalizeString(str2);

	if (s1 === s2) return 1;

	const words1 = new Set(s1.split(' '));
	const words2 = new Set(s2.split(' '));

	const intersection = new Set([...words1].filter((x) => words2.has(x)));
	const union = new Set([...words1, ...words2]);

	return intersection.size / union.size;
}

/**
 * Finds the best matching book from a list using fuzzy matching
 */
function findBestMatch<T extends { title: string; author: string }>(
	target: { title: string; author: string },
	candidates: T[],
	threshold: number
): T | null {
	let bestMatch: T | null = null;
	let bestScore = 0;

	for (const candidate of candidates) {
		const titleSimilarity = calculateSimilarity(target.title, candidate.title);
		const authorSimilarity = calculateSimilarity(target.author, candidate.author);

		// Weight title more heavily than author
		const score = titleSimilarity * 0.7 + authorSimilarity * 0.3;

		if (score > bestScore && score >= threshold) {
			bestScore = score;
			bestMatch = candidate;
		}
	}

	return bestMatch;
}

/**
 * Infers completion status from tags
 */
function inferStatusFromTags(tags: string[]): {
	status: 'finished' | 'started' | 'dnf' | 'unknown';
	confidence: 'high' | 'medium' | 'low';
} {
	const normalizedTags = tags.map((t) => normalizeString(t));

	// High confidence indicators
	if (normalizedTags.some((t) => t === 'finished' || t === 'completed' || t === 'read')) {
		return { status: 'finished', confidence: 'high' };
	}

	if (normalizedTags.some((t) => t === 'dnf' || t.includes('did not finish') || t === 'abandoned')) {
		return { status: 'dnf', confidence: 'high' };
	}

	// Medium confidence
	if (normalizedTags.some((t) => t.includes('5 star') || t.includes('5-star') || t === 'loved')) {
		return { status: 'finished', confidence: 'medium' };
	}

	if (
		normalizedTags.some(
			(t) => t === 'started' || t === 'reading' || t.includes('currently reading')
		)
	) {
		return { status: 'started', confidence: 'medium' };
	}

	return { status: 'unknown', confidence: 'low' };
}

/**
 * Infers completion status from borrow duration
 */
function inferStatusFromDuration(book: Book): {
	status: 'finished' | 'browsed' | 'unknown';
	confidence: 'high' | 'medium' | 'low';
} {
	if (!book.returnDate) {
		return { status: 'unknown', confidence: 'low' };
	}

	const borrowDurationMs = book.returnDate.getTime() - book.checkoutDate.getTime();
	const borrowDurationDays = borrowDurationMs / (1000 * 60 * 60 * 24);

	// Very quick returns are likely browsed
	if (borrowDurationDays < 2) {
		return { status: 'browsed', confidence: 'medium' };
	}

	// Standard borrow period suggests reading
	if (borrowDurationDays >= 5 && borrowDurationDays <= 21) {
		return { status: 'finished', confidence: 'low' };
	}

	return { status: 'unknown', confidence: 'low' };
}

/**
 * Merges a single book from timeline and tags sources
 */
function mergeBook(
	timelineBook: TimelineBook | null,
	taggedBook: TaggedBook | null,
	options: MergeOptions
): MergedBook {
	const sources: DataSource[] = [];
	const tags: string[] = [];
	let hadConflict = false;

	// Use timeline data as base if available
	const baseBook = timelineBook || taggedBook!;

	if (timelineBook) sources.push('libby-timeline');
	if (taggedBook) {
		sources.push('libby-tag');
		tags.push(...taggedBook.tags);
	}

	// Determine checkout date
	let checkoutDate = baseBook.checkoutDate;
	if (timelineBook && taggedBook) {
		const timelineDate = timelineBook.checkoutDate.getTime();
		const tagDate = taggedBook.checkoutDate.getTime();

		if (Math.abs(timelineDate - tagDate) > 24 * 60 * 60 * 1000) {
			// Dates differ by more than a day
			hadConflict = true;

			switch (options.dateConflictStrategy) {
				case 'prefer-timeline':
					checkoutDate = timelineBook.checkoutDate;
					break;
				case 'prefer-tags':
					checkoutDate = taggedBook.checkoutDate;
					break;
				case 'prefer-earliest':
					checkoutDate = new Date(Math.min(timelineDate, tagDate));
					break;
				case 'prefer-latest':
					checkoutDate = new Date(Math.max(timelineDate, tagDate));
					break;
			}
		}
	}

	// Determine format
	let format = baseBook.format;
	if (timelineBook && taggedBook && timelineBook.format !== taggedBook.format) {
		hadConflict = true;
		format =
			options.formatConflictStrategy === 'prefer-timeline'
				? timelineBook.format
				: taggedBook.format;
	}

	// Infer status
	let inferredStatus: MergedBook['inferredStatus'];
	let statusConfidence: MergedBook['statusConfidence'];

	if (tags.length > 0) {
		const tagStatus = inferStatusFromTags(tags);
		inferredStatus = tagStatus.status;
		statusConfidence = tagStatus.confidence;
	} else if (timelineBook) {
		const durationStatus = inferStatusFromDuration(timelineBook);
		inferredStatus = durationStatus.status;
		statusConfidence = durationStatus.confidence;
	}

	const merged: MergedBook = {
		title: timelineBook?.title || taggedBook!.title,
		author: timelineBook?.author || taggedBook!.author,
		format,
		checkoutDate,
		returnDate: timelineBook?.returnDate || taggedBook?.returnDate,
		renewalCount: timelineBook?.renewalCount,
		pages: timelineBook?.pages || taggedBook?.pages,
		durationMinutes: timelineBook?.durationMinutes || taggedBook?.durationMinutes,
		genre: timelineBook?.genre || taggedBook?.genre,
		isbn: timelineBook?.isbn || taggedBook?.isbn,
		library: timelineBook?.library || taggedBook?.library,
		coverUrl: timelineBook?.coverUrl || taggedBook?.coverUrl,
		tags,
		dataSources: sources.length > 1 ? [...sources, 'merged'] : sources,
		activityType: timelineBook?.activityType,
		inferredStatus,
		statusConfidence,
		hadConflict
	};

	if (hadConflict) {
		merged.sourceData = {
			timeline: timelineBook || undefined,
			tags: taggedBook || undefined
		};
	}

	return merged;
}

/**
 * Merges books from timeline and tags exports
 */
export function mergeBooks(
	timelineBooks: TimelineBook[],
	taggedBooks: TaggedBook[],
	options: Partial<MergeOptions> = {}
): MergeResult {
	const opts: MergeOptions = { ...DEFAULT_MERGE_OPTIONS, ...options };
	const result: MergeResult = {
		success: false,
		books: [],
		stats: {
			totalBooks: 0,
			fromTimelineOnly: 0,
			fromTagsOnly: 0,
			merged: 0,
			conflicts: 0
		},
		warnings: []
	};

	// Create lookup maps
	const timelineByKey = new Map<string, TimelineBook>();
	const tagsByKey = new Map<string, TaggedBook>();
	const processedTimelineKeys = new Set<string>();

	// Index timeline books
	for (const book of timelineBooks) {
		const key = createMatchKey(book.title, book.author);
		timelineByKey.set(key, book);
	}

	// Index tagged books
	for (const book of taggedBooks) {
		const key = createMatchKey(book.title, book.author);
		tagsByKey.set(key, book);
	}

	// First pass: exact matches
	for (const [key, timelineBook] of timelineByKey) {
		const taggedBook = tagsByKey.get(key);

		if (taggedBook) {
			// Exact match found
			const merged = mergeBook(timelineBook, taggedBook, opts);
			result.books.push(merged);
			result.stats.merged++;
			if (merged.hadConflict) result.stats.conflicts++;
			processedTimelineKeys.add(key);
			tagsByKey.delete(key);
		}
	}

	// Second pass: fuzzy matches for remaining tagged books
	const remainingTimelineBooks = [...timelineByKey.entries()].filter(
		([key]) => !processedTimelineKeys.has(key)
	);

	for (const [key, taggedBook] of tagsByKey) {
		const bestMatch = findBestMatch(
			taggedBook,
			remainingTimelineBooks.map(([, book]) => book),
			opts.titleMatchThreshold
		);

		if (bestMatch) {
			const merged = mergeBook(bestMatch, taggedBook, opts);
			result.books.push(merged);
			result.stats.merged++;
			if (merged.hadConflict) result.stats.conflicts++;

			// Mark as processed
			const matchKey = createMatchKey(bestMatch.title, bestMatch.author);
			processedTimelineKeys.add(matchKey);
			tagsByKey.delete(key);

			result.warnings.push(
				`Fuzzy matched "${taggedBook.title}" to "${bestMatch.title}" from timeline`
			);
		}
	}

	// Add remaining timeline-only books
	if (opts.includeTimelineOnly) {
		for (const [key, timelineBook] of timelineByKey) {
			if (!processedTimelineKeys.has(key)) {
				const merged = mergeBook(timelineBook, null, opts);
				result.books.push(merged);
				result.stats.fromTimelineOnly++;
			}
		}
	}

	// Add remaining tags-only books
	if (opts.includeTagsOnly) {
		for (const [, taggedBook] of tagsByKey) {
			const merged = mergeBook(null, taggedBook, opts);
			result.books.push(merged);
			result.stats.fromTagsOnly++;
		}
	}

	// Sort by checkout date (most recent first)
	result.books.sort((a, b) => b.checkoutDate.getTime() - a.checkoutDate.getTime());

	result.stats.totalBooks = result.books.length;
	result.success = result.books.length > 0;

	return result;
}

/**
 * Converts a MergedBook back to a standard Book (strips merge metadata)
 */
export function toBook(merged: MergedBook): Book {
	return {
		title: merged.title,
		author: merged.author,
		format: merged.format,
		checkoutDate: merged.checkoutDate,
		returnDate: merged.returnDate,
		renewalCount: merged.renewalCount,
		pages: merged.pages,
		durationMinutes: merged.durationMinutes,
		genre: merged.genre,
		isbn: merged.isbn,
		library: merged.library,
		coverUrl: merged.coverUrl
	};
}

/**
 * Converts an array of MergedBooks to standard Books
 */
export function toBooks(mergedBooks: MergedBook[]): Book[] {
	return mergedBooks.map(toBook);
}
