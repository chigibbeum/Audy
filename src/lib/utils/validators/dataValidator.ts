import { BookSchema, type Book } from '#lib/schemas/index.ts';
import { z } from 'zod';

/** Maximum file size in bytes (10MB) */
export const MAX_FILE_SIZE = 10 * 1024 * 1024;

/**
 * Supported file extensions: Libby's timeline export as JSON (preferred, it
 * includes formats and exact times) or CSV. XLSX is not supported.
 */
export const SUPPORTED_EXTENSIONS = ['.json', '.csv'];

/** Supported MIME types */
export const SUPPORTED_MIME_TYPES = ['application/json', 'text/csv'];

/** Validation result */
export interface ValidationResult {
	valid: boolean;
	errors: string[];
	warnings: string[];
}

/** File validation result */
export interface FileValidationResult extends ValidationResult {
	fileType: 'json' | 'csv' | 'unknown';
}

/**
 * Validates a file before processing
 */
export function validateFile(file: File): FileValidationResult {
	const result: FileValidationResult = {
		valid: true,
		errors: [],
		warnings: [],
		fileType: 'unknown'
	};

	// Check file size
	if (file.size > MAX_FILE_SIZE) {
		result.valid = false;
		result.errors.push(`File size (${formatBytes(file.size)}) exceeds maximum allowed (${formatBytes(MAX_FILE_SIZE)})`);
	}

	if (file.size === 0) {
		result.valid = false;
		result.errors.push('File is empty');
		return result;
	}

	// Determine file type from extension
	const extension = getFileExtension(file.name);
	const mimeType = file.type.toLowerCase();

	if (extension === '.json' || mimeType === 'application/json') {
		result.fileType = 'json';
	} else if (extension === '.csv' || mimeType === 'text/csv') {
		result.fileType = 'csv';
	} else {
		result.valid = false;
		result.errors.push(
			`Unsupported file type: ${extension || mimeType}. Please upload your Libby timeline export (JSON or CSV).`
		);
	}

	return result;
}

/**
 * Validates an array of books
 */
export function validateBooks(books: Book[]): ValidationResult {
	const result: ValidationResult = {
		valid: true,
		errors: [],
		warnings: []
	};

	if (!books || books.length === 0) {
		result.valid = false;
		result.errors.push('No books found in data');
		return result;
	}

	const seenBooks = new Map<string, number>();
	const currentYear = new Date().getFullYear();

	for (let i = 0; i < books.length; i++) {
		const book = books[i];
		const rowNum = i + 1;

		// Validate required fields
		if (!book.title || book.title.trim() === '') {
			result.errors.push(`Row ${rowNum}: Missing title`);
			result.valid = false;
			continue;
		}

		// Check for duplicates
		const bookKey = `${book.title.toLowerCase()}|${book.author?.toLowerCase() || ''}|${book.checkoutDate?.toISOString().split('T')[0] || ''}`;
		const existingRow = seenBooks.get(bookKey);
		if (existingRow) {
			result.warnings.push(`Row ${rowNum}: Possible duplicate of row ${existingRow} ("${book.title}")`);
		} else {
			seenBooks.set(bookKey, rowNum);
		}

		// Validate dates
		if (book.checkoutDate) {
			const checkoutYear = book.checkoutDate.getFullYear();
			if (checkoutYear < 2010 || checkoutYear > currentYear + 1) {
				result.warnings.push(`Row ${rowNum}: Unusual checkout year (${checkoutYear}) for "${book.title}"`);
			}
		}

		if (book.returnDate && book.checkoutDate) {
			if (book.returnDate < book.checkoutDate) {
				result.warnings.push(`Row ${rowNum}: Return date is before checkout date for "${book.title}"`);
			}
		}

		// Validate numeric fields
		if (book.pages !== undefined && (book.pages < 1 || book.pages > 10000)) {
			result.warnings.push(`Row ${rowNum}: Unusual page count (${book.pages}) for "${book.title}"`);
		}

		if (book.durationMinutes !== undefined && (book.durationMinutes < 1 || book.durationMinutes > 10000)) {
			result.warnings.push(`Row ${rowNum}: Unusual duration (${book.durationMinutes} min) for "${book.title}"`);
		}

		// Validate format consistency
		if (book.format === 'audiobook' && book.pages && !book.durationMinutes) {
			result.warnings.push(`Row ${rowNum}: Audiobook "${book.title}" has pages but no duration`);
		}

		if (book.format === 'ebook' && book.durationMinutes && !book.pages) {
			result.warnings.push(`Row ${rowNum}: Ebook "${book.title}" has duration but no pages`);
		}
	}

	// Overall validation
	if (result.errors.length > 0) {
		result.valid = false;
	}

	return result;
}

/**
 * Validates date range of books
 */
export function validateDateRange(books: Book[], year?: number): ValidationResult {
	const result: ValidationResult = {
		valid: true,
		errors: [],
		warnings: []
	};

	if (books.length === 0) {
		result.valid = false;
		result.errors.push('No books to validate');
		return result;
	}

	const dates = books
		.map((b) => b.checkoutDate)
		.filter((d): d is Date => d !== undefined);

	if (dates.length === 0) {
		result.valid = false;
		result.errors.push('No valid checkout dates found');
		return result;
	}

	const years = [...new Set(dates.map((d) => d.getFullYear()))];

	if (year) {
		const booksInYear = dates.filter((d) => d.getFullYear() === year).length;
		if (booksInYear === 0) {
			result.valid = false;
			result.errors.push(`No books found for year ${year}`);
		} else if (booksInYear < dates.length) {
			result.warnings.push(`${dates.length - booksInYear} books are from years other than ${year}`);
		}
	} else if (years.length > 2) {
		result.warnings.push(`Data spans ${years.length} different years: ${years.sort().join(', ')}`);
	}

	return result;
}

/**
 * Finds and returns duplicate books
 */
export function findDuplicates(books: Book[]): Book[][] {
	const groups = new Map<string, Book[]>();

	for (const book of books) {
		const key = `${book.title.toLowerCase()}|${book.author?.toLowerCase() || ''}`;
		const existing = groups.get(key) || [];
		existing.push(book);
		groups.set(key, existing);
	}

	return Array.from(groups.values()).filter((group) => group.length > 1);
}

/**
 * Formats bytes to human readable string
 */
function formatBytes(bytes: number): string {
	if (bytes === 0) return '0 Bytes';
	const k = 1024;
	const sizes = ['Bytes', 'KB', 'MB', 'GB'];
	const i = Math.floor(Math.log(bytes) / Math.log(k));
	return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * Gets the file extension from a filename
 */
function getFileExtension(filename: string): string {
	const lastDot = filename.lastIndexOf('.');
	return lastDot !== -1 ? filename.slice(lastDot).toLowerCase() : '';
}

/**
 * Validates raw data against the Book schema
 * Returns validated books and any validation errors
 */
export function validateRawBooks(rawData: unknown[]): {
	valid: Book[];
	errors: Array<{ index: number; issues: string[] }>;
} {
	const valid: Book[] = [];
	const errors: Array<{ index: number; issues: string[] }> = [];

	for (let i = 0; i < rawData.length; i++) {
		const result = BookSchema.safeParse(rawData[i]);
		if (result.success) {
			valid.push(result.data);
		} else {
			errors.push({
				index: i,
				issues: result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`)
			});
		}
	}

	return { valid, errors };
}

/**
 * Zod schema for file validation
 */
export const FileValidationSchema = z.object({
	name: z.string(),
	size: z.number().max(MAX_FILE_SIZE, `File size exceeds ${MAX_FILE_SIZE / (1024 * 1024)}MB limit`),
	type: z.string()
});
