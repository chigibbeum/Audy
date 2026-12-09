import Papa from 'papaparse';
import { BookSchema, type Book, type BookFormat } from '#lib/schemas/index.ts';

/** Activity types in Libby timeline exports */
export type TimelineActivityType = 'borrow' | 'return' | 'renewal' | 'hold' | 'unknown';

/** A book entry from Libby timeline with activity metadata */
export interface TimelineBook extends Book {
	/** Type of activity that generated this entry */
	activityType: TimelineActivityType;
	/** When this activity occurred */
	activityDate: Date;
	/** Every borrow of this book, oldest first (re-borrows count as separate loans) */
	borrowDates: Date[];
	/** Source of this data */
	dataSource: 'libby-timeline';
}

/** Result of parsing a timeline export file */
export interface TimelineParseResult {
	success: boolean;
	books: TimelineBook[];
	/** Summary of activities found */
	activitySummary: {
		borrows: number;
		returns: number;
		renewals: number;
		holds: number;
		unknown: number;
	};
	/** Date range of the timeline data */
	dateRange: {
		earliest: Date | null;
		latest: Date | null;
	};
	errors: string[];
	warnings: string[];
}

/** Known column name mappings for Libby timeline exports */
const TIMELINE_COLUMN_MAPPINGS: Record<string, string[]> = {
	title: ['title', 'book title', 'name', 'book name'],
	author: ['author', 'authors', 'creator', 'by'],
	format: ['format', 'type', 'media type', 'media'],
	activityType: ['activity', 'activity type', 'action', 'type', 'event'],
	activityDate: [
		'timestamp',
		'activity date',
		'date',
		'time',
		'when',
		'checkout date',
		'borrow date'
	],
	checkoutDate: ['checkout date', 'borrow date', 'date borrowed', 'checked out'],
	returnDate: ['return date', 'returned', 'date returned', 'due date'],
	renewalCount: ['renewals', 'renewal count', 'times renewed'],
	isbn: ['isbn', 'isbn-13', 'isbn13'],
	library: ['library', 'library name', 'branch'],
	coverUrl: ['cover', 'cover url', 'cover image', 'image', 'thumbnail']
};

/** Keywords to identify activity types */
const ACTIVITY_KEYWORDS: Record<TimelineActivityType, string[]> = {
	borrow: ['borrow', 'borrowed', 'checkout', 'checked out', 'loan'],
	return: ['return', 'returned', 'checkin', 'checked in'],
	renewal: ['renew', 'renewed', 'renewal', 'extended'],
	hold: ['hold', 'placed hold', 'on hold', 'waiting'],
	unknown: []
};

/**
 * Finds the matching column name from the CSV headers
 */
function findColumn(headers: string[], fieldName: string): string | null {
	const possibleNames = TIMELINE_COLUMN_MAPPINGS[fieldName] || [fieldName];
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
 * Handles various Libby date formats
 */
function parseDate(value: string | undefined): Date | undefined {
	if (!value || value.trim() === '') return undefined;

	const dateStr = value.trim();

	// ISO format (2024-01-15 or 2024-01-15T12:00:00)
	let date = new Date(dateStr);
	if (!isNaN(date.getTime())) return date;

	// "Month DD, YYYY HH:MM" format (Libby timestamp format)
	// e.g., "January 19, 2026 01:19"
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

	// YYYY-MM-DD format
	const isoMatch = dateStr.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
	if (isoMatch) {
		date = new Date(parseInt(isoMatch[1]), parseInt(isoMatch[2]) - 1, parseInt(isoMatch[3]));
		if (!isNaN(date.getTime())) return date;
	}

	return undefined;
}

/**
 * Determines the book format from a string value
 */
export function parseFormat(value: string | undefined): BookFormat {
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
 * Determines the activity type from a string value
 */
export function parseActivityType(value: string | undefined): TimelineActivityType {
	if (!value) return 'unknown';

	const normalized = value.toLowerCase().trim();

	for (const [activityType, keywords] of Object.entries(ACTIVITY_KEYWORDS)) {
		if (activityType === 'unknown') continue;
		if (keywords.some((keyword) => normalized.includes(keyword))) {
			return activityType as TimelineActivityType;
		}
	}

	return 'unknown';
}

/**
 * Parses an integer from a string value
 */
function parseNumber(value: string | undefined): number | undefined {
	if (!value || value.trim() === '') return undefined;

	const num = parseInt(value.trim(), 10);
	return isNaN(num) ? undefined : num;
}

/**
 * Creates a unique key for a book to track activity history
 */
function createBookKey(title: string, author: string, format: BookFormat): string {
	return `${title.toLowerCase().trim()}|${author.toLowerCase().trim()}|${format}`;
}

/**
 * Parses a Libby timeline export CSV and extracts books with activity metadata
 */
export function parseTimelineExport(csvContent: string): TimelineParseResult {
	const result: TimelineParseResult = {
		success: false,
		books: [],
		activitySummary: {
			borrows: 0,
			returns: 0,
			renewals: 0,
			holds: 0,
			unknown: 0
		},
		dateRange: {
			earliest: null,
			latest: null
		},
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
		result.errors.push('No data found in timeline export file');
		return result;
	}

	const headers = parsed.meta.fields || [];

	// Find column mappings
	const titleCol = findColumn(headers, 'title');
	const authorCol = findColumn(headers, 'author');
	const formatCol = findColumn(headers, 'format');
	const activityTypeCol = findColumn(headers, 'activityType');
	const activityDateCol = findColumn(headers, 'activityDate');
	const checkoutDateCol = findColumn(headers, 'checkoutDate');
	const returnDateCol = findColumn(headers, 'returnDate');
	const renewalCountCol = findColumn(headers, 'renewalCount');
	const isbnCol = findColumn(headers, 'isbn');
	const libraryCol = findColumn(headers, 'library');
	const coverUrlCol = findColumn(headers, 'coverUrl');

	// Validate required columns
	if (!titleCol) {
		result.errors.push('Could not find title column. Expected: title, book title, name');
		return result;
	}

	// Track books and their activity history
	const bookActivities = new Map<
		string,
		{
			book: TimelineBook;
			borrowDates: Date[];
			returnDates: Date[];
			renewalCount: number;
		}
	>();

	// Parse each row
	for (let i = 0; i < parsed.data.length; i++) {
		const row = parsed.data[i];

		const title = row[titleCol!]?.trim();
		if (!title) {
			result.warnings.push(`Row ${i + 2}: Skipping row with empty title`);
			continue;
		}

		const author = authorCol ? row[authorCol]?.trim() || 'Unknown Author' : 'Unknown Author';
		const format = formatCol ? parseFormat(row[formatCol]) : 'ebook';
		const bookKey = createBookKey(title, author, format);

		// Parse activity type and date
		const activityType = activityTypeCol
			? parseActivityType(row[activityTypeCol])
			: parseActivityTypeFromContext(row, headers);

		const activityDate =
			(activityDateCol ? parseDate(row[activityDateCol]) : undefined) ||
			(checkoutDateCol ? parseDate(row[checkoutDateCol]) : undefined);

		if (!activityDate) {
			result.warnings.push(`Row ${i + 2}: Could not parse activity date for "${title}"`);
		}

		// Update activity summary
		result.activitySummary[
			activityType === 'unknown' ? 'unknown' : `${activityType}s` as keyof typeof result.activitySummary
		]++;

		// Update date range
		if (activityDate) {
			if (!result.dateRange.earliest || activityDate < result.dateRange.earliest) {
				result.dateRange.earliest = activityDate;
			}
			if (!result.dateRange.latest || activityDate > result.dateRange.latest) {
				result.dateRange.latest = activityDate;
			}
		}

		// Track book activities
		const existing = bookActivities.get(bookKey);
		if (existing) {
			// Update existing book entry
			if (activityType === 'borrow' && activityDate) {
				existing.borrowDates.push(activityDate);
			} else if (activityType === 'return' && activityDate) {
				existing.returnDates.push(activityDate);
			} else if (activityType === 'renewal') {
				existing.renewalCount++;
			}
			continue;
		}

		// Build raw book data
		const rawBook = {
			title,
			author,
			format,
			checkoutDate: activityDate || new Date(),
			returnDate: returnDateCol ? parseDate(row[returnDateCol]) : undefined,
			renewalCount: renewalCountCol ? parseNumber(row[renewalCountCol]) : undefined,
			isbn: isbnCol ? row[isbnCol]?.trim() || undefined : undefined,
			library: libraryCol ? row[libraryCol]?.trim() || undefined : undefined,
			coverUrl: coverUrlCol ? row[coverUrlCol]?.trim() || undefined : undefined
		};

		// Validate with Zod schema
		const parseResult = BookSchema.safeParse(rawBook);
		if (parseResult.success) {
			const timelineBook: TimelineBook = {
				...parseResult.data,
				activityType,
				activityDate: activityDate || new Date(),
				borrowDates: [],
				dataSource: 'libby-timeline'
			};

			bookActivities.set(bookKey, {
				book: timelineBook,
				borrowDates: activityType === 'borrow' && activityDate ? [activityDate] : [],
				returnDates: activityType === 'return' && activityDate ? [activityDate] : [],
				renewalCount: activityType === 'renewal' ? 1 : 0
			});
		} else {
			const issues = parseResult.error.issues.map((i) => i.message).join(', ');
			result.warnings.push(`Row ${i + 2}: Validation failed for "${title}" - ${issues}`);
		}
	}

	// Consolidate book data
	for (const { book, borrowDates, returnDates, renewalCount } of bookActivities.values()) {
		// Use earliest borrow date as checkout date
		if (borrowDates.length > 0) {
			borrowDates.sort((a, b) => a.getTime() - b.getTime());
			book.checkoutDate = borrowDates[0];
		}
		book.borrowDates = borrowDates;

		// Use latest return date
		if (returnDates.length > 0) {
			returnDates.sort((a, b) => b.getTime() - a.getTime());
			book.returnDate = returnDates[0];
		}

		// Set renewal count
		if (renewalCount > 0) {
			book.renewalCount = renewalCount;
		}

		result.books.push(book);
	}

	// Sort books by checkout date (most recent first)
	result.books.sort((a, b) => b.checkoutDate.getTime() - a.checkoutDate.getTime());

	result.success = result.books.length > 0;

	if (result.books.length === 0) {
		result.errors.push('No valid book entries found in timeline export');
	}

	return result;
}

/**
 * Attempts to infer activity type from row context when no explicit column exists
 */
function parseActivityTypeFromContext(
	row: Record<string, string>,
	headers: string[]
): TimelineActivityType {
	// Check all values in the row for activity keywords
	for (const header of headers) {
		const value = row[header]?.toLowerCase() || '';
		for (const [activityType, keywords] of Object.entries(ACTIVITY_KEYWORDS)) {
			if (activityType === 'unknown') continue;
			if (keywords.some((keyword) => value.includes(keyword))) {
				return activityType as TimelineActivityType;
			}
		}
	}

	// Default to borrow if we can't determine
	return 'borrow';
}

/**
 * Parses a timeline export file from a File object
 */
export async function parseTimelineExportFile(file: File): Promise<TimelineParseResult> {
	return new Promise((resolve) => {
		const reader = new FileReader();

		reader.onload = (event) => {
			const content = event.target?.result as string;
			resolve(parseTimelineExport(content));
		};

		reader.onerror = () => {
			resolve({
				success: false,
				books: [],
				activitySummary: {
					borrows: 0,
					returns: 0,
					renewals: 0,
					holds: 0,
					unknown: 0
				},
				dateRange: {
					earliest: null,
					latest: null
				},
				errors: ['Failed to read file'],
				warnings: []
			});
		};

		reader.readAsText(file);
	});
}

/**
 * Estimates if a book was likely finished based on borrow duration
 * Short borrows (< 2 days) are likely browsed, not read
 * Long borrows (> 5 days) are more likely to be read
 */
export function estimateReadingCompletion(book: TimelineBook): {
	likely: 'finished' | 'started' | 'browsed' | 'unknown';
	confidence: 'high' | 'medium' | 'low';
	reason: string;
} {
	if (!book.returnDate) {
		return {
			likely: 'unknown',
			confidence: 'low',
			reason: 'Book has no return date'
		};
	}

	const borrowDurationMs = book.returnDate.getTime() - book.checkoutDate.getTime();
	const borrowDurationDays = borrowDurationMs / (1000 * 60 * 60 * 24);

	// Quick returns are likely browsed
	if (borrowDurationDays < 2) {
		return {
			likely: 'browsed',
			confidence: 'medium',
			reason: `Returned after ${Math.round(borrowDurationDays * 24)} hours`
		};
	}

	// Very long borrows with renewals suggest active reading
	if (borrowDurationDays > 14 && (book.renewalCount || 0) > 0) {
		return {
			likely: 'finished',
			confidence: 'medium',
			reason: `Kept for ${Math.round(borrowDurationDays)} days with ${book.renewalCount} renewal(s)`
		};
	}

	// Standard borrow period suggests likely finished
	if (borrowDurationDays >= 5 && borrowDurationDays <= 21) {
		return {
			likely: 'finished',
			confidence: 'low',
			reason: `Typical reading period of ${Math.round(borrowDurationDays)} days`
		};
	}

	// Short but not immediate return
	if (borrowDurationDays >= 2 && borrowDurationDays < 5) {
		return {
			likely: 'started',
			confidence: 'low',
			reason: `Short borrow of ${Math.round(borrowDurationDays)} days`
		};
	}

	return {
		likely: 'unknown',
		confidence: 'low',
		reason: 'Unable to determine reading status'
	};
}
