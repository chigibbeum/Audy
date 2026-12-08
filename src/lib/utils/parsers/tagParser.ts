import Papa from 'papaparse';
import { BookSchema, type Book, type BookFormat } from '#lib/schemas/index.ts';

/** A book with associated tags from Libby tag export */
export interface TaggedBook extends Book {
	/** Tags associated with this book */
	tags: string[];
	/** Source of this data */
	dataSource: 'libby-tag';
}

/** Result of parsing a tag export file */
export interface TagParseResult {
	success: boolean;
	books: TaggedBook[];
	/** Unique tags found in the export */
	discoveredTags: string[];
	errors: string[];
	warnings: string[];
}

/** Known column name mappings for Libby tag exports */
const TAG_COLUMN_MAPPINGS: Record<string, string[]> = {
	title: ['title', 'book title', 'name', 'book name'],
	author: ['author', 'authors', 'creator', 'by'],
	format: ['format', 'type', 'media type', 'media'],
	tag: ['tag', 'tag name', 'tags', 'label', 'shelf', 'category'],
	tagDate: ['tag date', 'date tagged', 'added date', 'date added'],
	checkoutDate: ['checkout date', 'borrow date', 'date borrowed', 'checked out', 'activity date'],
	returnDate: ['return date', 'returned', 'date returned'],
	isbn: ['isbn', 'isbn-13', 'isbn13'],
	library: ['library', 'library name', 'branch'],
	coverUrl: ['cover', 'cover url', 'cover image', 'image', 'thumbnail']
};

/** Common Libby smart tags and their meanings */
const SMART_TAGS: Record<string, string> = {
	borrowed: 'Borrowed Smart Tag - Currently or previously borrowed',
	'want to read': 'Want to Read - Items on hold or wishlist',
	finished: 'User-marked as finished reading',
	dnf: 'Did Not Finish',
	'did not finish': 'Did Not Finish'
};

/**
 * Finds the matching column name from the CSV headers
 */
function findColumn(headers: string[], fieldName: string): string | null {
	const possibleNames = TAG_COLUMN_MAPPINGS[fieldName] || [fieldName];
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

	const dateStr = value.trim();

	// ISO format
	let date = new Date(dateStr);
	if (!isNaN(date.getTime())) return date;

	// "Month DD, YYYY HH:MM" format (Libby timestamp format)
	const libbyMatch = dateStr.match(/^(\w+)\s+(\d{1,2}),\s+(\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/);
	if (libbyMatch) {
		const months: Record<string, number> = {
			january: 0,
			february: 1,
			march: 2,
			april: 3,
			may: 4,
			june: 5,
			july: 6,
			august: 7,
			september: 8,
			october: 9,
			november: 10,
			december: 11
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
 * Normalizes a tag name for consistent comparison
 */
function normalizeTag(tag: string): string {
	return tag.toLowerCase().trim().replace(/\s+/g, '-');
}

/**
 * Checks if a tag is a known smart tag
 */
export function isSmartTag(tag: string): boolean {
	return normalizeTag(tag) in SMART_TAGS || tag.toLowerCase() === 'borrowed';
}

/**
 * Gets the description of a smart tag
 */
export function getSmartTagDescription(tag: string): string | undefined {
	return SMART_TAGS[normalizeTag(tag)];
}

/**
 * Creates a unique key for a book to identify duplicates
 */
function createBookKey(title: string, author: string): string {
	return `${title.toLowerCase().trim()}|${author.toLowerCase().trim()}`;
}

/**
 * Parses a Libby tag export CSV and extracts books with their tags
 */
export function parseTagExport(csvContent: string): TagParseResult {
	const result: TagParseResult = {
		success: false,
		books: [],
		discoveredTags: [],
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
		result.errors.push('No data found in tag export file');
		return result;
	}

	const headers = parsed.meta.fields || [];

	// Find column mappings
	const titleCol = findColumn(headers, 'title');
	const authorCol = findColumn(headers, 'author');
	const formatCol = findColumn(headers, 'format');
	const tagCol = findColumn(headers, 'tag');
	const tagDateCol = findColumn(headers, 'tagDate');
	const checkoutDateCol = findColumn(headers, 'checkoutDate');
	const returnDateCol = findColumn(headers, 'returnDate');
	const isbnCol = findColumn(headers, 'isbn');
	const libraryCol = findColumn(headers, 'library');
	const coverUrlCol = findColumn(headers, 'coverUrl');

	// Validate required columns
	if (!titleCol) {
		result.errors.push('Could not find title column. Expected: title, book title, name');
		return result;
	}

	if (!tagCol) {
		result.warnings.push(
			'Could not find tag column. This may not be a tag export file. Expected: tag, tags, label'
		);
	}

	// Track unique books by title+author to consolidate tags
	const bookMap = new Map<string, TaggedBook>();
	const allTags = new Set<string>();

	// Parse each row
	for (let i = 0; i < parsed.data.length; i++) {
		const row = parsed.data[i];

		const title = row[titleCol!]?.trim();
		if (!title) {
			result.warnings.push(`Row ${i + 2}: Skipping row with empty title`);
			continue;
		}

		const author = authorCol ? row[authorCol]?.trim() || 'Unknown Author' : 'Unknown Author';
		const bookKey = createBookKey(title, author);

		// Extract tag from row
		const tagValue = tagCol ? row[tagCol]?.trim() : undefined;
		if (tagValue) {
			allTags.add(tagValue);
		}

		// Check if we've seen this book before
		const existingBook = bookMap.get(bookKey);
		if (existingBook) {
			// Add the tag to existing book if not already present
			if (tagValue && !existingBook.tags.includes(tagValue)) {
				existingBook.tags.push(tagValue);
			}
			continue;
		}

		// Determine checkout date - prefer explicit checkout date, then tag date
		const checkoutDate = checkoutDateCol
			? parseDate(row[checkoutDateCol])
			: tagDateCol
				? parseDate(row[tagDateCol])
				: undefined;

		if (!checkoutDate) {
			result.warnings.push(`Row ${i + 2}: Could not parse date for "${title}"`);
		}

		// Build raw book data
		const rawBook = {
			title,
			author,
			format: formatCol ? parseFormat(row[formatCol]) : 'ebook',
			checkoutDate: checkoutDate || new Date(),
			returnDate: returnDateCol ? parseDate(row[returnDateCol]) : undefined,
			isbn: isbnCol ? row[isbnCol]?.trim() || undefined : undefined,
			library: libraryCol ? row[libraryCol]?.trim() || undefined : undefined,
			coverUrl: coverUrlCol ? row[coverUrlCol]?.trim() || undefined : undefined
		};

		// Validate with Zod schema
		const parseResult = BookSchema.safeParse(rawBook);
		if (parseResult.success) {
			const taggedBook: TaggedBook = {
				...parseResult.data,
				tags: tagValue ? [tagValue] : [],
				dataSource: 'libby-tag'
			};
			bookMap.set(bookKey, taggedBook);
		} else {
			const issues = parseResult.error.issues.map((i) => i.message).join(', ');
			result.warnings.push(`Row ${i + 2}: Validation failed for "${title}" - ${issues}`);
		}
	}

	result.books = Array.from(bookMap.values());
	result.discoveredTags = Array.from(allTags).sort();
	result.success = result.books.length > 0;

	if (result.books.length === 0) {
		result.errors.push('No valid book entries found in tag export');
	}

	return result;
}

/**
 * Parses a tag export file from a File object
 */
export async function parseTagExportFile(file: File): Promise<TagParseResult> {
	return new Promise((resolve) => {
		const reader = new FileReader();

		reader.onload = (event) => {
			const content = event.target?.result as string;
			resolve(parseTagExport(content));
		};

		reader.onerror = () => {
			resolve({
				success: false,
				books: [],
				discoveredTags: [],
				errors: ['Failed to read file'],
				warnings: []
			});
		};

		reader.readAsText(file);
	});
}

/**
 * Infers completion status from tags
 * Returns a suggested status based on tag names
 */
export function inferStatusFromTags(
	tags: string[]
): 'finished' | 'started' | 'dnf' | 'unread' | null {
	const normalizedTags = tags.map(normalizeTag);

	// Check for explicit status tags
	if (normalizedTags.some((t) => t === 'finished' || t === 'completed' || t === 'read')) {
		return 'finished';
	}

	if (normalizedTags.some((t) => t === 'dnf' || t === 'did-not-finish' || t === 'abandoned')) {
		return 'dnf';
	}

	if (
		normalizedTags.some(
			(t) =>
				t === 'started' ||
				t === 'in-progress' ||
				t === 'reading' ||
				t === 'currently-reading'
		)
	) {
		return 'started';
	}

	if (
		normalizedTags.some(
			(t) =>
				t === 'unread' ||
				t === 'to-read' ||
				t === 'want-to-read' ||
				t === 'tbr'
		)
	) {
		return 'unread';
	}

	return null;
}
