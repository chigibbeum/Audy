import type { Book, LibbyExport } from '$lib/schemas';
import { parseCSV, parseCSVFile } from '$lib/utils/parsers/csvParser';
import { parseXLSXFile } from '$lib/utils/parsers/xlsxParser';
import { validateBooks, validateDateRange, validateFile } from '$lib/utils/validators';

/**
 * Result of processing an uploaded file
 */
export interface ProcessingResult {
	success: boolean;
	data?: {
		export: LibbyExport;
	};
	errors: string[];
	warnings: string[];
}

/**
 * Options for processing
 */
export interface ProcessingOptions {
	/** Target year to filter by (optional) */
	year?: number;
	/** Callback for progress updates */
	onProgress?: (stage: ProcessingStage, progress: number) => void;
}

/**
 * Processing stages
 */
export type ProcessingStage = 'reading' | 'parsing' | 'validating' | 'processing' | 'complete';

/**
 * Process an uploaded file through the complete pipeline
 */
export async function processFile(
	file: File,
	options: ProcessingOptions = {}
): Promise<ProcessingResult> {
	const { year, onProgress } = options;
	const errors: string[] = [];
	const warnings: string[] = [];

	try {
		// Stage 1: Validate file
		onProgress?.('reading', 10);
		const fileValidation = validateFile(file);
		if (!fileValidation.valid) {
			return {
				success: false,
				errors: fileValidation.errors,
				warnings: fileValidation.warnings
			};
		}

		// Stage 2: Parse file
		onProgress?.('parsing', 30);
		let books: Book[] = [];

		if (fileValidation.fileType === 'csv') {
			const parseResult = await parseCSVFile(file);
			if (!parseResult.success) {
				return {
					success: false,
					errors: parseResult.errors,
					warnings: parseResult.warnings
				};
			}
			books = parseResult.books;
			warnings.push(...parseResult.warnings);
		} else if (fileValidation.fileType === 'xlsx') {
			const parseResult = await parseXLSXFile(file);
			if (!parseResult.success) {
				return {
					success: false,
					errors: parseResult.errors,
					warnings: parseResult.warnings
				};
			}
			books = parseResult.books;
			warnings.push(...parseResult.warnings);
		}

		// Stage 3: Validate data
		onProgress?.('validating', 50);

		const bookValidation = validateBooks(books);
		if (!bookValidation.valid) {
			errors.push(...bookValidation.errors);
		}
		warnings.push(...bookValidation.warnings);

		const dateValidation = validateDateRange(books, year);
		if (!dateValidation.valid) {
			errors.push(...dateValidation.errors);
		}
		warnings.push(...dateValidation.warnings);

		if (errors.length > 0) {
			return { success: false, errors, warnings };
		}

		// Stage 4: Build the normalized import
		onProgress?.('processing', 70);

		// Determine the year from data if not specified
		const targetYear = year || getMostCommonYear(books);

		// Create LibbyExport object
		const exportData: LibbyExport = {
			uploadDate: new Date(),
			dataSource: fileValidation.fileType as 'csv' | 'xlsx',
			year: targetYear,
			books
		};

		// Complete
		onProgress?.('complete', 100);

		return {
			success: true,
			data: {
				export: exportData
			},
			errors: [],
			warnings
		};
	} catch (error) {
		const message = error instanceof Error ? error.message : 'Unknown error occurred';
		return {
			success: false,
			errors: [message],
			warnings
		};
	}
}

/**
 * Process raw CSV content through the pipeline
 */
export async function processCSVContent(
	content: string,
	options: ProcessingOptions = {}
): Promise<ProcessingResult> {
	const { year, onProgress } = options;
	const warnings: string[] = [];

	try {
		// Parse
		onProgress?.('parsing', 30);
		const parseResult = parseCSV(content);

		if (!parseResult.success) {
			return {
				success: false,
				errors: parseResult.errors,
				warnings: parseResult.warnings
			};
		}

		const books = parseResult.books;
		warnings.push(...parseResult.warnings);

		// Validate
		onProgress?.('validating', 50);

		const bookValidation = validateBooks(books);
		if (!bookValidation.valid) {
			return {
				success: false,
				errors: bookValidation.errors,
				warnings: [...warnings, ...bookValidation.warnings]
			};
		}
		warnings.push(...bookValidation.warnings);

		const dateValidation = validateDateRange(books, year);
		warnings.push(...dateValidation.warnings);
		if (!dateValidation.valid) {
			return {
				success: false,
				errors: dateValidation.errors,
				warnings
			};
		}

		// Process
		onProgress?.('processing', 70);

		const targetYear = year || getMostCommonYear(books);

		const exportData: LibbyExport = {
			uploadDate: new Date(),
			dataSource: 'csv',
			year: targetYear,
			books
		};

		onProgress?.('complete', 100);

		return {
			success: true,
			data: {
				export: exportData
			},
			errors: [],
			warnings
		};
	} catch (error) {
		const message = error instanceof Error ? error.message : 'Unknown error occurred';
		return {
			success: false,
			errors: [message],
			warnings
		};
	}
}

/**
 * Get the most common year from a list of books
 */
function getMostCommonYear(books: Book[]): number {
	const yearCounts = new Map<number, number>();

	for (const book of books) {
		const bookYear = book.checkoutDate.getFullYear();
		yearCounts.set(bookYear, (yearCounts.get(bookYear) || 0) + 1);
	}

	let maxYear = new Date().getFullYear();
	let maxCount = 0;

	for (const [bookYear, count] of yearCounts) {
		if (count > maxCount) {
			maxCount = count;
			maxYear = bookYear;
		}
	}

	return maxYear;
}

/**
 * Filter books by year
 */
export function filterBooksByYear(books: Book[], year: number): Book[] {
	return books.filter((book) => book.checkoutDate.getFullYear() === year);
}

/**
 * Get available years from books
 */
export function getAvailableYears(books: Book[]): number[] {
	const years = new Set<number>();
	for (const book of books) {
		years.add(book.checkoutDate.getFullYear());
	}
	return Array.from(years).sort((a, b) => b - a);
}
