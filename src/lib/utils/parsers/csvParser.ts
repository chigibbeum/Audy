import Papa from 'papaparse';
import { BookSchema, type Book, type BookFormat } from '#lib/schemas/index.ts';

/** Result of parsing a CSV file */
export interface ParseResult {
	success: boolean;
	books: Book[];
	errors: string[];
	warnings: string[];
}

/** Known column name mappings for Libby exports */
const COLUMN_MAPPINGS: Record<string, string[]> = {
	title: ['title', 'book title', 'name', 'book name'],
	author: ['author', 'authors', 'creator', 'by'],
	format: ['format', 'type', 'media type', 'media'],
	checkoutDate: ['checkout date', 'borrow date', 'date borrowed', 'checked out', 'activity date', 'timestamp'],
	returnDate: ['return date', 'returned', 'date returned', 'due date'],
	pages: ['pages', 'page count', 'length'],
	durationMinutes: ['duration', 'length', 'time', 'runtime', 'duration (minutes)'],
	genre: ['genre', 'category', 'subject', 'genres'],
	isbn: ['isbn', 'isbn-13', 'isbn13'],
	library: ['library', 'library name', 'branch'],
	coverUrl: ['cover', 'cover url', 'cover image', 'image', 'thumbnail']
};

/**
 * Finds the matching column name from the CSV headers
 */
function findColumn(headers: string[], fieldName: string): string | null {
	const possibleNames = COLUMN_MAPPINGS[fieldName] || [fieldName];
	const normalizedHeaders = headers.map((h) => h.toLowerCase().trim());

	for (const name of possibleNames) {
		const index = normalizedHeaders.indexOf(name.toLowerCase());
		if (index !== -1) {
			return headers[index];
		}
	}
	return null;
}

/**
 * Parses a date string into a Date object
 */
function parseDate(value: string | undefined): Date | undefined {
	if (!value || value.trim() === '') return undefined;

	// Try various date formats
	const dateStr = value.trim();

	// ISO format
	let date = new Date(dateStr);
	if (!isNaN(date.getTime())) return date;

	// "Month DD, YYYY HH:MM" format (Libby timestamp format)
	// e.g., "January 19, 2026 01:19"
	const libbyMatch = dateStr.match(
		/^(\w+)\s+(\d{1,2}),\s+(\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/
	);
	if (libbyMatch) {
		const months: Record<string, number> = {
			january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
			july: 6, august: 7, september: 8, october: 9, november: 10, december: 11
		};
		const monthIndex = months[libbyMatch[1].toLowerCase()];
		if (monthIndex !== undefined) {
			const day = parseInt(libbyMatch[2]);
			const year = parseInt(libbyMatch[3]);
			const hour = libbyMatch[4] ? parseInt(libbyMatch[4]) : 0;
			const minute = libbyMatch[5] ? parseInt(libbyMatch[5]) : 0;
			date = new Date(year, monthIndex, day, hour, minute);
			if (!isNaN(date.getTime())) return date;
		}
	}

	// MM/DD/YYYY format
	const mdyMatch = dateStr.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
	if (mdyMatch) {
		date = new Date(parseInt(mdyMatch[3]), parseInt(mdyMatch[1]) - 1, parseInt(mdyMatch[2]));
		if (!isNaN(date.getTime())) return date;
	}

	// DD/MM/YYYY format (European)
	const dmyMatch = dateStr.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
	if (dmyMatch) {
		date = new Date(parseInt(dmyMatch[3]), parseInt(dmyMatch[2]) - 1, parseInt(dmyMatch[1]));
		if (!isNaN(date.getTime())) return date;
	}

	return undefined;
}

/**
 * Determines the book format from a string value
 */
function parseFormat(value: string | undefined): BookFormat {
	if (!value) return 'ebook';

	const normalized = value.toLowerCase().trim();

	if (normalized.includes('audio') || normalized.includes('audiobook')) {
		return 'audiobook';
	}
	if (normalized.includes('magazine') || normalized.includes('periodical')) {
		return 'magazine';
	}
	return 'ebook';
}

/**
 * Parses a number from a string value
 */
function parseNumber(value: string | undefined): number | undefined {
	if (!value || value.trim() === '') return undefined;

	const num = parseInt(value.trim(), 10);
	return isNaN(num) ? undefined : num;
}

/**
 * Parses a CSV file and extracts book data
 */
export function parseCSV(csvContent: string): ParseResult {
	const result: ParseResult = {
		success: false,
		books: [],
		errors: [],
		warnings: []
	};

	// Parse CSV with PapaParse
	const parsed = Papa.parse<Record<string, string>>(csvContent, {
		header: true,
		skipEmptyLines: true,
		transformHeader: (header) => header.trim()
	});

	if (parsed.errors.length > 0) {
		result.errors = parsed.errors.map((e) => `Row ${e.row}: ${e.message}`);
	}

	if (!parsed.data || parsed.data.length === 0) {
		result.errors.push('No data found in CSV file');
		return result;
	}

	const headers = parsed.meta.fields || [];

	// Find column mappings
	const titleCol = findColumn(headers, 'title');
	const authorCol = findColumn(headers, 'author');
	const formatCol = findColumn(headers, 'format');
	const checkoutDateCol = findColumn(headers, 'checkoutDate');
	const returnDateCol = findColumn(headers, 'returnDate');
	const pagesCol = findColumn(headers, 'pages');
	const durationCol = findColumn(headers, 'durationMinutes');
	const genreCol = findColumn(headers, 'genre');
	const isbnCol = findColumn(headers, 'isbn');
	const libraryCol = findColumn(headers, 'library');
	const coverUrlCol = findColumn(headers, 'coverUrl');

	// Validate required columns
	if (!titleCol) {
		result.errors.push('Could not find title column. Expected: title, book title, name');
		return result;
	}

	if (!checkoutDateCol) {
		result.warnings.push('Could not find checkout date column. Using current date as fallback.');
	}

	// Parse each row
	for (let i = 0; i < parsed.data.length; i++) {
		const row = parsed.data[i];

		const title = row[titleCol!]?.trim();
		if (!title) {
			result.warnings.push(`Row ${i + 2}: Skipping row with empty title`);
			continue;
		}

		const checkoutDate = checkoutDateCol ? parseDate(row[checkoutDateCol]) : undefined;
		if (!checkoutDate) {
			result.warnings.push(`Row ${i + 2}: Could not parse checkout date for "${title}"`);
		}

		// Build raw book data
		const rawBook = {
			title,
			author: authorCol ? row[authorCol]?.trim() || 'Unknown Author' : 'Unknown Author',
			format: formatCol ? parseFormat(row[formatCol]) : 'ebook',
			checkoutDate: checkoutDate || new Date(),
			returnDate: returnDateCol ? parseDate(row[returnDateCol]) : undefined,
			pages: pagesCol ? parseNumber(row[pagesCol]) : undefined,
			durationMinutes: durationCol ? parseNumber(row[durationCol]) : undefined,
			genre: genreCol ? row[genreCol]?.trim() || undefined : undefined,
			isbn: isbnCol ? row[isbnCol]?.trim() || undefined : undefined,
			library: libraryCol ? row[libraryCol]?.trim() || undefined : undefined,
			coverUrl: coverUrlCol ? row[coverUrlCol]?.trim() || undefined : undefined
		};

		// Validate with Zod schema
		const parseResult = BookSchema.safeParse(rawBook);
		if (parseResult.success) {
			result.books.push(parseResult.data);
		} else {
			const issues = parseResult.error.issues.map((i) => i.message).join(', ');
			result.warnings.push(`Row ${i + 2}: Validation failed for "${title}" - ${issues}`);
		}
	}

	result.success = result.books.length > 0;

	if (result.books.length === 0) {
		result.errors.push('No valid book entries found in CSV');
	}

	return result;
}

/**
 * Parses a CSV file from a File object
 */
export async function parseCSVFile(file: File): Promise<ParseResult> {
	return new Promise((resolve) => {
		const reader = new FileReader();

		reader.onload = (event) => {
			const content = event.target?.result as string;
			resolve(parseCSV(content));
		};

		reader.onerror = () => {
			resolve({
				success: false,
				books: [],
				errors: ['Failed to read file'],
				warnings: []
			});
		};

		reader.readAsText(file);
	});
}
