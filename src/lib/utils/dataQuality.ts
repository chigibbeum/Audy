/**
 * Data quality and graceful degradation utilities.
 * Handles missing data elegantly and shows what's available.
 */

import type { Book } from '$lib/schemas';
import type { LibraryBook } from '$lib/stores/library';

/** Data quality level */
export type DataQuality = 'complete' | 'good' | 'partial' | 'minimal';

/** Field availability status */
export interface FieldAvailability {
	field: string;
	available: number;
	total: number;
	percentage: number;
	label: string;
}

/** Data quality report for a collection */
export interface DataQualityReport {
	/** Overall quality level */
	quality: DataQuality;
	/** Quality score (0-100) */
	score: number;
	/** Number of books analyzed */
	totalBooks: number;
	/** Field-by-field availability */
	fields: FieldAvailability[];
	/** Features that can be shown */
	availableFeatures: string[];
	/** Features that are limited or unavailable */
	limitedFeatures: string[];
	/** Suggestions for improving data quality */
	suggestions: string[];
}

/** Feature requirements - which fields are needed for each feature */
const FEATURE_REQUIREMENTS: Record<string, { required: string[]; optional: string[] }> = {
	basicStats: {
		required: ['title', 'author'],
		optional: ['format']
	},
	monthlyBreakdown: {
		required: ['checkoutDate'],
		optional: ['returnDate']
	},
	readingDuration: {
		required: ['checkoutDate', 'returnDate'],
		optional: []
	},
	formatBreakdown: {
		required: ['format'],
		optional: []
	},
	authorStats: {
		required: ['author'],
		optional: []
	},
	genreStats: {
		required: ['genre'],
		optional: []
	},
	pageStats: {
		required: ['pages'],
		optional: []
	},
	listeningStats: {
		required: ['durationMinutes'],
		optional: []
	},
	coverGallery: {
		required: ['coverUrl'],
		optional: []
	},
	completionAnalysis: {
		required: ['checkoutDate'],
		optional: ['returnDate', 'completionStatus']
	}
};

/** Field labels for display */
const FIELD_LABELS: Record<string, string> = {
	title: 'Book Titles',
	author: 'Authors',
	format: 'Formats',
	checkoutDate: 'Checkout Dates',
	returnDate: 'Return Dates',
	pages: 'Page Counts',
	durationMinutes: 'Audio Durations',
	genre: 'Genres',
	isbn: 'ISBNs',
	coverUrl: 'Cover Images',
	completionStatus: 'Completion Status',
	library: 'Library Names'
};

/** Feature labels for display */
const FEATURE_LABELS: Record<string, string> = {
	basicStats: 'Basic Reading Stats',
	monthlyBreakdown: 'Monthly Reading Breakdown',
	readingDuration: 'Reading Duration Analysis',
	formatBreakdown: 'Format Breakdown (eBooks vs Audiobooks)',
	authorStats: 'Favorite Authors',
	genreStats: 'Genre Analysis',
	pageStats: 'Pages Read Statistics',
	listeningStats: 'Listening Time Statistics',
	coverGallery: 'Book Cover Gallery',
	completionAnalysis: 'Completion Analysis'
};

/**
 * Check if a field has a value
 */
function hasValue(book: Book | LibraryBook, field: string): boolean {
	const value = (book as Record<string, unknown>)[field];

	if (value === undefined || value === null) return false;
	if (typeof value === 'string' && value.trim() === '') return false;
	if (value instanceof Date && isNaN(value.getTime())) return false;

	return true;
}

/**
 * Analyze field availability across a collection
 */
export function analyzeFieldAvailability(
	books: Array<Book | LibraryBook>
): FieldAvailability[] {
	const fields = [
		'title',
		'author',
		'format',
		'checkoutDate',
		'returnDate',
		'pages',
		'durationMinutes',
		'genre',
		'isbn',
		'coverUrl',
		'completionStatus',
		'library'
	];

	return fields.map((field) => {
		const available = books.filter((book) => hasValue(book, field)).length;
		const percentage = books.length > 0 ? Math.round((available / books.length) * 100) : 0;

		return {
			field,
			available,
			total: books.length,
			percentage,
			label: FIELD_LABELS[field] || field
		};
	});
}

/**
 * Determine which features are available based on data
 */
export function determineAvailableFeatures(
	fieldAvailability: FieldAvailability[]
): { available: string[]; limited: string[] } {
	const availabilityMap = new Map(
		fieldAvailability.map((f) => [f.field, f.percentage])
	);

	const available: string[] = [];
	const limited: string[] = [];

	for (const [feature, requirements] of Object.entries(FEATURE_REQUIREMENTS)) {
		const requiredAvailability = requirements.required.map(
			(f) => availabilityMap.get(f) || 0
		);
		const minRequired = Math.min(...requiredAvailability);

		if (minRequired >= 80) {
			available.push(feature);
		} else if (minRequired >= 30) {
			limited.push(feature);
		}
		// Features with < 30% data are considered unavailable
	}

	return { available, limited };
}

/**
 * Calculate overall data quality score
 */
export function calculateQualityScore(
	fieldAvailability: FieldAvailability[]
): { score: number; quality: DataQuality } {
	// Weight fields by importance
	const weights: Record<string, number> = {
		title: 20,
		author: 15,
		checkoutDate: 15,
		format: 10,
		returnDate: 10,
		pages: 8,
		durationMinutes: 7,
		genre: 5,
		coverUrl: 5,
		isbn: 3,
		completionStatus: 2
	};

	let totalWeight = 0;
	let weightedScore = 0;

	for (const field of fieldAvailability) {
		const weight = weights[field.field] || 1;
		totalWeight += weight;
		weightedScore += field.percentage * weight;
	}

	const score = totalWeight > 0 ? Math.round(weightedScore / totalWeight) : 0;

	let quality: DataQuality;
	if (score >= 80) {
		quality = 'complete';
	} else if (score >= 60) {
		quality = 'good';
	} else if (score >= 40) {
		quality = 'partial';
	} else {
		quality = 'minimal';
	}

	return { score, quality };
}

/**
 * Generate suggestions for improving data quality
 */
export function generateSuggestions(
	fieldAvailability: FieldAvailability[]
): string[] {
	const suggestions: string[] = [];

	const lowFields = fieldAvailability.filter((f) => f.percentage < 50);

	// Check for missing core fields
	const titleField = fieldAvailability.find((f) => f.field === 'title');
	if (titleField && titleField.percentage < 90) {
		suggestions.push('Some books are missing titles - consider reviewing your data');
	}

	const dateField = fieldAvailability.find((f) => f.field === 'checkoutDate');
	if (dateField && dateField.percentage < 70) {
		suggestions.push('Many checkout dates are missing - try exporting your Timeline from Libby');
	}

	const returnField = fieldAvailability.find((f) => f.field === 'returnDate');
	if (returnField && returnField.percentage < 50) {
		suggestions.push(
			'Return dates help calculate reading duration - include returned books in your export'
		);
	}

	const genreField = fieldAvailability.find((f) => f.field === 'genre');
	if (genreField && genreField.percentage < 30) {
		suggestions.push('Enrich your data to add genre information for better insights');
	}

	const coverField = fieldAvailability.find((f) => f.field === 'coverUrl');
	if (coverField && coverField.percentage < 30) {
		suggestions.push('Enrich your data to fetch book covers for a better visual experience');
	}

	const pageField = fieldAvailability.find((f) => f.field === 'pages');
	if (pageField && pageField.percentage < 30) {
		suggestions.push('Page counts help track total pages read - enrich data to add them');
	}

	return suggestions.slice(0, 3); // Max 3 suggestions
}

/**
 * Generate a complete data quality report
 */
export function analyzeDataQuality(
	books: Array<Book | LibraryBook>
): DataQualityReport {
	if (books.length === 0) {
		return {
			quality: 'minimal',
			score: 0,
			totalBooks: 0,
			fields: [],
			availableFeatures: [],
			limitedFeatures: [],
			suggestions: ['Upload your Libby export to get started']
		};
	}

	const fields = analyzeFieldAvailability(books);
	const { score, quality } = calculateQualityScore(fields);
	const { available, limited } = determineAvailableFeatures(fields);
	const suggestions = generateSuggestions(fields);

	return {
		quality,
		score,
		totalBooks: books.length,
		fields,
		availableFeatures: available.map((f) => FEATURE_LABELS[f] || f),
		limitedFeatures: limited.map((f) => FEATURE_LABELS[f] || f),
		suggestions
	};
}

/**
 * Get a user-friendly quality description
 */
export function getQualityDescription(quality: DataQuality): string {
	const descriptions: Record<DataQuality, string> = {
		complete: 'Your data is excellent! All features are available.',
		good: 'Your data is good. Most features will work well.',
		partial: 'Some data is missing. Some features may be limited.',
		minimal: 'Limited data available. Consider enriching or re-exporting.'
	};
	return descriptions[quality];
}

/**
 * Get quality badge color
 */
export function getQualityColor(quality: DataQuality): string {
	const colors: Record<DataQuality, string> = {
		complete: '#10b981', // Green
		good: '#3b82f6', // Blue
		partial: '#f59e0b', // Amber
		minimal: '#ef4444' // Red
	};
	return colors[quality];
}

/**
 * Check if a specific feature is available
 */
export function isFeatureAvailable(
	feature: keyof typeof FEATURE_REQUIREMENTS,
	books: Array<Book | LibraryBook>,
	minPercentage: number = 30
): boolean {
	const requirements = FEATURE_REQUIREMENTS[feature];
	if (!requirements) return false;

	const fieldAvailability = analyzeFieldAvailability(books);
	const availabilityMap = new Map(
		fieldAvailability.map((f) => [f.field, f.percentage])
	);

	return requirements.required.every(
		(field) => (availabilityMap.get(field) || 0) >= minPercentage
	);
}

/**
 * Get fallback content for unavailable features
 */
export function getFallbackMessage(feature: string): string {
	const fallbacks: Record<string, string> = {
		genreStats: "Genre data isn't available. Enrich your library to see genre insights.",
		pageStats: "Page counts aren't available for your books.",
		listeningStats: "Audiobook duration data isn't available.",
		coverGallery: "Book covers aren't available. Enrich your library to fetch them.",
		readingDuration: "Return dates are needed to calculate reading duration.",
		completionAnalysis: "More data is needed for completion analysis."
	};
	return fallbacks[feature] || 'This feature requires additional data.';
}

/**
 * Safely get a book field with fallback
 */
export function safeGet<T>(
	book: Book | LibraryBook,
	field: string,
	fallback: T
): T {
	const value = (book as Record<string, unknown>)[field];

	if (value === undefined || value === null) return fallback;
	if (typeof value === 'string' && value.trim() === '') return fallback;
	if (value instanceof Date && isNaN(value.getTime())) return fallback;

	return value as T;
}

/**
 * Filter books that have required fields
 */
export function filterBooksWithFields<T extends Book | LibraryBook>(
	books: T[],
	requiredFields: string[]
): T[] {
	return books.filter((book) =>
		requiredFields.every((field) => hasValue(book, field))
	);
}
