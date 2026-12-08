import type { Book } from '$lib/schemas';
import type { MergedBook } from './dataMerger';
import type { LibraryBook } from '$lib/stores/library';

/** Possible completion statuses */
export type CompletionStatus = 'finished' | 'started' | 'dnf' | 'browsed' | 'unread' | 'unknown';

/** Confidence level for status inference */
export type ConfidenceLevel = 'high' | 'medium' | 'low';

/** Result of completion analysis for a single book */
export interface CompletionAnalysis {
	/** Inferred completion status */
	status: CompletionStatus;
	/** Confidence level of the inference */
	confidence: ConfidenceLevel;
	/** Reasons for the inference */
	reasons: string[];
	/** Score breakdown for transparency */
	signals: {
		tagSignal?: { status: CompletionStatus; weight: number };
		durationSignal?: { status: CompletionStatus; weight: number };
		renewalSignal?: { status: CompletionStatus; weight: number };
		formatSignal?: { status: CompletionStatus; weight: number };
	};
}

/** Result of batch completion analysis */
export interface BatchAnalysisResult {
	/** Analysis for each book */
	analyses: Map<string, CompletionAnalysis>;
	/** Summary statistics */
	summary: {
		total: number;
		finished: number;
		started: number;
		dnf: number;
		browsed: number;
		unread: number;
		unknown: number;
		highConfidence: number;
		mediumConfidence: number;
		lowConfidence: number;
	};
}

/** Options for completion analysis */
export interface AnalysisOptions {
	/** Weight for tag signals (0-1) */
	tagWeight?: number;
	/** Weight for duration signals (0-1) */
	durationWeight?: number;
	/** Weight for renewal signals (0-1) */
	renewalWeight?: number;
	/** Minimum borrow days to consider as "engaged" */
	minEngagedDays?: number;
	/** Maximum borrow days to consider as "browsed" */
	maxBrowsedDays?: number;
	/** Average pages per day for reading estimate */
	avgPagesPerDay?: number;
	/** Average audiobook hours per day */
	avgAudioHoursPerDay?: number;
}

const DEFAULT_OPTIONS: Required<AnalysisOptions> = {
	tagWeight: 1.0,
	durationWeight: 0.6,
	renewalWeight: 0.4,
	minEngagedDays: 3,
	maxBrowsedDays: 1,
	avgPagesPerDay: 50,
	avgAudioHoursPerDay: 2
};

/** Tags that indicate finished status */
const FINISHED_TAGS = new Set([
	'finished',
	'completed',
	'read',
	'done',
	'complete'
]);

/** Tags that indicate DNF status */
const DNF_TAGS = new Set([
	'dnf',
	'did-not-finish',
	'did not finish',
	'abandoned',
	'quit',
	'dropped'
]);

/** Tags that indicate started/in-progress status */
const STARTED_TAGS = new Set([
	'started',
	'in-progress',
	'in progress',
	'reading',
	'currently-reading',
	'currently reading',
	'listening'
]);

/** Tags that indicate unread/to-read status */
const UNREAD_TAGS = new Set([
	'unread',
	'to-read',
	'to read',
	'want-to-read',
	'want to read',
	'tbr',
	'wishlist',
	'on-hold',
	'on hold'
]);

/**
 * Normalizes a tag for comparison
 */
function normalizeTag(tag: string): string {
	return tag.toLowerCase().trim();
}

/**
 * Calculates borrow duration in days
 */
function calculateBorrowDays(checkoutDate: Date, returnDate?: Date): number {
	const end = returnDate || new Date();
	const diffMs = end.getTime() - checkoutDate.getTime();
	return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}

/**
 * Estimates expected reading time based on book properties
 */
function estimateReadingDays(
	book: Book | MergedBook | LibraryBook,
	options: Required<AnalysisOptions>
): number | null {
	if (book.format === 'audiobook' && book.durationMinutes) {
		const hours = book.durationMinutes / 60;
		return Math.ceil(hours / options.avgAudioHoursPerDay);
	}

	if (book.pages) {
		return Math.ceil(book.pages / options.avgPagesPerDay);
	}

	// Default estimates based on format
	if (book.format === 'audiobook') {
		return 7; // ~14 hours at 2 hrs/day
	}
	if (book.format === 'magazine') {
		return 1;
	}
	return 7; // Default for ebooks without page count
}

/**
 * Analyzes tags to determine completion status
 */
function analyzeTagSignal(tags: string[]): { status: CompletionStatus; weight: number } | null {
	if (!tags || tags.length === 0) return null;

	const normalizedTags = tags.map(normalizeTag);

	// Check for explicit status tags (highest priority)
	for (const tag of normalizedTags) {
		if (FINISHED_TAGS.has(tag)) {
			return { status: 'finished', weight: 1.0 };
		}
	}

	for (const tag of normalizedTags) {
		if (DNF_TAGS.has(tag)) {
			return { status: 'dnf', weight: 1.0 };
		}
	}

	for (const tag of normalizedTags) {
		if (STARTED_TAGS.has(tag)) {
			return { status: 'started', weight: 0.9 };
		}
	}

	for (const tag of normalizedTags) {
		if (UNREAD_TAGS.has(tag)) {
			return { status: 'unread', weight: 0.9 };
		}
	}

	return null;
}

/**
 * Analyzes borrow duration to infer completion status
 */
function analyzeDurationSignal(
	book: Book | MergedBook | LibraryBook,
	options: Required<AnalysisOptions>
): { status: CompletionStatus; weight: number } | null {
	const borrowDays = calculateBorrowDays(book.checkoutDate, book.returnDate);
	const expectedDays = estimateReadingDays(book, options);

	// Very short borrow (likely just browsing)
	if (borrowDays <= options.maxBrowsedDays) {
		return { status: 'browsed', weight: 0.7 };
	}

	// If we have expected reading time
	if (expectedDays !== null) {
		const ratio = borrowDays / expectedDays;

		// Borrowed for at least expected reading time - likely finished
		if (ratio >= 0.8 && book.returnDate) {
			return { status: 'finished', weight: 0.5 };
		}

		// Borrowed for much longer than expected (2x+) - might be slow reader or DNF
		if (ratio >= 2.0 && book.returnDate) {
			return { status: 'finished', weight: 0.3 };
		}

		// Borrowed for less than half expected time
		if (ratio < 0.5 && book.returnDate) {
			return { status: 'dnf', weight: 0.4 };
		}
	}

	// No return date - book might still be out or data incomplete
	if (!book.returnDate) {
		// If it's been a while, probably still reading
		if (borrowDays >= options.minEngagedDays) {
			return { status: 'started', weight: 0.4 };
		}
	}

	// Reasonable borrow duration with return - likely finished
	if (book.returnDate && borrowDays >= options.minEngagedDays) {
		return { status: 'finished', weight: 0.4 };
	}

	return null;
}

/**
 * Analyzes renewal count to infer engagement level
 */
function analyzeRenewalSignal(
	book: Book | MergedBook | LibraryBook
): { status: CompletionStatus; weight: number } | null {
	const renewals = book.renewalCount || 0;

	if (renewals >= 2) {
		// Multiple renewals suggest high engagement - likely finishing
		return { status: 'finished', weight: 0.6 };
	}

	if (renewals === 1) {
		// Single renewal suggests continued interest
		return { status: 'started', weight: 0.3 };
	}

	return null;
}

/**
 * Analyzes format-specific patterns
 */
function analyzeFormatSignal(
	book: Book | MergedBook | LibraryBook
): { status: CompletionStatus; weight: number } | null {
	// Magazines are typically read quickly or browsed
	if (book.format === 'magazine') {
		const borrowDays = calculateBorrowDays(book.checkoutDate, book.returnDate);
		if (borrowDays <= 7) {
			return { status: 'finished', weight: 0.5 };
		}
		return { status: 'browsed', weight: 0.3 };
	}

	return null;
}

/**
 * Combines multiple signals into a final status and confidence
 */
function combineSignals(
	signals: CompletionAnalysis['signals'],
	options: Required<AnalysisOptions>
): { status: CompletionStatus; confidence: ConfidenceLevel } {
	const statusScores: Record<CompletionStatus, number> = {
		finished: 0,
		started: 0,
		dnf: 0,
		browsed: 0,
		unread: 0,
		unknown: 0
	};

	let totalWeight = 0;
	let signalCount = 0;

	// Apply tag signal
	if (signals.tagSignal) {
		const weight = signals.tagSignal.weight * options.tagWeight;
		statusScores[signals.tagSignal.status] += weight;
		totalWeight += weight;
		signalCount++;
	}

	// Apply duration signal
	if (signals.durationSignal) {
		const weight = signals.durationSignal.weight * options.durationWeight;
		statusScores[signals.durationSignal.status] += weight;
		totalWeight += weight;
		signalCount++;
	}

	// Apply renewal signal
	if (signals.renewalSignal) {
		const weight = signals.renewalSignal.weight * options.renewalWeight;
		statusScores[signals.renewalSignal.status] += weight;
		totalWeight += weight;
		signalCount++;
	}

	// Apply format signal
	if (signals.formatSignal) {
		const weight = signals.formatSignal.weight * 0.3;
		statusScores[signals.formatSignal.status] += weight;
		totalWeight += weight;
		signalCount++;
	}

	// Find the status with highest score
	let bestStatus: CompletionStatus = 'unknown';
	let bestScore = 0;

	for (const [status, score] of Object.entries(statusScores) as [CompletionStatus, number][]) {
		if (score > bestScore) {
			bestScore = score;
			bestStatus = status;
		}
	}

	// Determine confidence based on score strength and signal agreement
	let confidence: ConfidenceLevel = 'low';

	if (totalWeight > 0) {
		const normalizedScore = bestScore / totalWeight;

		if (signals.tagSignal && signals.tagSignal.weight >= 0.9) {
			// Tag signals are very reliable
			confidence = 'high';
		} else if (normalizedScore >= 0.7 && signalCount >= 2) {
			confidence = 'high';
		} else if (normalizedScore >= 0.5 || signalCount >= 2) {
			confidence = 'medium';
		}
	}

	return { status: bestStatus, confidence };
}

/**
 * Generates human-readable reasons for the analysis
 */
function generateReasons(signals: CompletionAnalysis['signals']): string[] {
	const reasons: string[] = [];

	if (signals.tagSignal) {
		switch (signals.tagSignal.status) {
			case 'finished':
				reasons.push('Has "finished" or similar tag');
				break;
			case 'dnf':
				reasons.push('Has "DNF" or "abandoned" tag');
				break;
			case 'started':
				reasons.push('Has "reading" or "in progress" tag');
				break;
			case 'unread':
				reasons.push('Has "to read" or "TBR" tag');
				break;
		}
	}

	if (signals.durationSignal) {
		switch (signals.durationSignal.status) {
			case 'finished':
				reasons.push('Borrow duration suggests completion');
				break;
			case 'browsed':
				reasons.push('Very short borrow (likely browsed)');
				break;
			case 'dnf':
				reasons.push('Returned earlier than expected');
				break;
			case 'started':
				reasons.push('Currently borrowed or recently checked out');
				break;
		}
	}

	if (signals.renewalSignal) {
		switch (signals.renewalSignal.status) {
			case 'finished':
				reasons.push('Multiple renewals indicate engagement');
				break;
			case 'started':
				reasons.push('Renewed once, showing continued interest');
				break;
		}
	}

	if (signals.formatSignal) {
		switch (signals.formatSignal.status) {
			case 'finished':
				reasons.push('Magazine format with typical reading period');
				break;
			case 'browsed':
				reasons.push('Magazine format with brief borrow');
				break;
		}
	}

	if (reasons.length === 0) {
		reasons.push('Insufficient data for confident inference');
	}

	return reasons;
}

/**
 * Analyzes a single book to determine completion status
 */
export function analyzeCompletion(
	book: Book | MergedBook | LibraryBook,
	tags: string[] = [],
	options: AnalysisOptions = {}
): CompletionAnalysis {
	const opts = { ...DEFAULT_OPTIONS, ...options };

	// Gather all tags (from book if available, plus explicit tags)
	const allTags = [
		...tags,
		...((book as MergedBook).tags || []),
		...((book as LibraryBook).userEdits?.tags || [])
	];

	// Analyze each signal
	const signals: CompletionAnalysis['signals'] = {
		tagSignal: analyzeTagSignal(allTags) || undefined,
		durationSignal: analyzeDurationSignal(book, opts) || undefined,
		renewalSignal: analyzeRenewalSignal(book) || undefined,
		formatSignal: analyzeFormatSignal(book) || undefined
	};

	// Combine signals
	const { status, confidence } = combineSignals(signals, opts);

	// Generate reasons
	const reasons = generateReasons(signals);

	return {
		status,
		confidence,
		reasons,
		signals
	};
}

/**
 * Analyzes multiple books and returns batch results
 */
export function analyzeCompletionBatch(
	books: (Book | MergedBook | LibraryBook)[],
	options: AnalysisOptions = {}
): BatchAnalysisResult {
	const analyses = new Map<string, CompletionAnalysis>();
	const summary = {
		total: books.length,
		finished: 0,
		started: 0,
		dnf: 0,
		browsed: 0,
		unread: 0,
		unknown: 0,
		highConfidence: 0,
		mediumConfidence: 0,
		lowConfidence: 0
	};

	for (const book of books) {
		// Create a unique key for the book
		const key = (book as LibraryBook).id || `${book.title}|${book.author}`;

		const analysis = analyzeCompletion(book, [], options);
		analyses.set(key, analysis);

		// Update summary
		summary[analysis.status]++;

		switch (analysis.confidence) {
			case 'high':
				summary.highConfidence++;
				break;
			case 'medium':
				summary.mediumConfidence++;
				break;
			case 'low':
				summary.lowConfidence++;
				break;
		}
	}

	return { analyses, summary };
}

/**
 * Suggests the most likely status for a book based on available data
 */
export function suggestStatus(
	book: Book | MergedBook | LibraryBook,
	tags: string[] = []
): CompletionStatus {
	const analysis = analyzeCompletion(book, tags);
	return analysis.status;
}

/**
 * Returns true if the analysis has high confidence
 */
export function isHighConfidence(analysis: CompletionAnalysis): boolean {
	return analysis.confidence === 'high';
}

/**
 * Returns true if the book appears to have been read/completed
 */
export function wasLikelyRead(
	book: Book | MergedBook | LibraryBook,
	tags: string[] = []
): boolean {
	const analysis = analyzeCompletion(book, tags);
	return (
		analysis.status === 'finished' &&
		(analysis.confidence === 'high' || analysis.confidence === 'medium')
	);
}

/**
 * Returns true if the book appears to have been only browsed
 */
export function wasLikelyBrowsed(
	book: Book | MergedBook | LibraryBook,
	tags: string[] = []
): boolean {
	const analysis = analyzeCompletion(book, tags);
	return analysis.status === 'browsed';
}
