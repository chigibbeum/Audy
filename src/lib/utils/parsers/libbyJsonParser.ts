import {
	BookSchema,
	LibbyTimelineEntrySchema,
	LibbyTimelineExportSchema,
	type LibbyTimelineEntry
} from '#lib/schemas/index.ts';
import {
	parseActivityType,
	parseFormat,
	type TimelineActivityType,
	type TimelineBook,
	type TimelineParseResult
} from './timelineParser.ts';

/** Groups one book's activity while the timeline is read */
interface BookActivity {
	entry: LibbyTimelineEntry;
	borrowDates: Date[];
	returnDates: Date[];
	renewalCount: number;
}

type ActivitySummaryKey = keyof TimelineParseResult['activitySummary'];

const SUMMARY_KEY: Record<TimelineActivityType, ActivitySummaryKey> = {
	borrow: 'borrows',
	return: 'returns',
	renewal: 'renewals',
	hold: 'holds',
	unknown: 'unknown'
};

function emptyResult(): TimelineParseResult {
	return {
		success: false,
		books: [],
		activitySummary: { borrows: 0, returns: 0, renewals: 0, holds: 0, unknown: 0 },
		dateRange: { earliest: null, latest: null },
		errors: [],
		warnings: []
	};
}

/**
 * Key that identifies one book across timeline entries. Libby's `titleId`
 * is preferred: it separates editions that share a title and author (for
 * example the ebook and audiobook of the same book).
 */
function bookKey(entry: LibbyTimelineEntry): string {
	if (entry.title.titleId) return `id:${entry.title.titleId}`;
	const author = (entry.author ?? '').toLowerCase();
	const format = entry.cover?.format?.toLowerCase() ?? '';
	return `text:${entry.title.text.toLowerCase()}|${author}|${format}`;
}

function extendRange(date: Date, range: TimelineParseResult['dateRange']): void {
	if (!range.earliest || date < range.earliest) range.earliest = date;
	if (!range.latest || date > range.latest) range.latest = date;
}

/**
 * Parses Libby's JSON timeline export into books with their loan history.
 *
 * Returns the same `TimelineParseResult` as the CSV timeline parser, so the
 * rest of the import pipeline doesn't care which export the user chose. The
 * JSON export is preferred: it includes each item's format and exact
 * timestamps, which the CSV export lacks.
 *
 * A malformed entry is skipped with a warning; the import fails only when
 * the file isn't a Libby timeline or no entry is usable.
 */
export function parseLibbyTimelineJson(content: string): TimelineParseResult {
	const result = emptyResult();

	let raw: unknown;
	try {
		raw = JSON.parse(content);
	} catch {
		result.errors.push('This file is not valid JSON.');
		return result;
	}

	const envelope = LibbyTimelineExportSchema.safeParse(raw);
	if (!envelope.success) {
		result.errors.push("This doesn't look like a Libby timeline export (no \"timeline\" list found).");
		return result;
	}

	const activities = new Map<string, BookActivity>();

	envelope.data.timeline.forEach((rawEntry, index) => {
		const parsed = LibbyTimelineEntrySchema.safeParse(rawEntry);
		if (!parsed.success) {
			const issues = parsed.error.issues.map((issue) => issue.message).join(', ');
			result.warnings.push(`Entry ${index + 1}: skipped (${issues})`);
			return;
		}

		const entry = parsed.data;
		const date = new Date(entry.timestamp);
		const activity = parseActivityType(entry.activity);

		result.activitySummary[SUMMARY_KEY[activity]]++;
		extendRange(date, result.dateRange);

		const key = bookKey(entry);
		let book = activities.get(key);
		if (!book) {
			book = { entry, borrowDates: [], returnDates: [], renewalCount: 0 };
			activities.set(key, book);
		}

		if (activity === 'borrow') book.borrowDates.push(date);
		else if (activity === 'return') book.returnDates.push(date);
		else if (activity === 'renewal') book.renewalCount++;
	});

	for (const { entry, borrowDates, returnDates, renewalCount } of activities.values()) {
		borrowDates.sort((a, b) => a.getTime() - b.getTime());
		returnDates.sort((a, b) => a.getTime() - b.getTime());

		const firstActivity = borrowDates[0] ?? returnDates[0];
		if (!firstActivity) {
			// Only holds or unrecognized activity: not a loan, nothing to summarize.
			continue;
		}

		const book = BookSchema.safeParse({
			title: entry.title.text,
			author: entry.author || undefined,
			format: parseFormat(entry.cover?.format),
			checkoutDate: firstActivity,
			returnDate: returnDates.at(-1),
			renewalCount: renewalCount > 0 ? renewalCount : undefined,
			publisher: entry.publisher || undefined,
			isbn: entry.isbn || undefined,
			coverUrl: entry.cover?.url || undefined,
			coverColor: /^#[0-9a-f]{6}$/i.test(entry.cover?.color ?? '') ? entry.cover?.color : undefined,
			library: entry.library?.text || undefined
		});

		if (!book.success) {
			const issues = book.error.issues.map((issue) => issue.message).join(', ');
			result.warnings.push(`"${entry.title.text}": skipped (${issues})`);
			continue;
		}

		const timelineBook: TimelineBook = {
			...book.data,
			activityType: borrowDates.length > 0 ? 'borrow' : 'return',
			activityDate: borrowDates.at(-1) ?? firstActivity,
			borrowDates,
			dataSource: 'libby-timeline'
		};
		result.books.push(timelineBook);
	}

	// Most recent first, matching the CSV parser
	result.books.sort((a, b) => b.checkoutDate.getTime() - a.checkoutDate.getTime());

	result.success = result.books.length > 0;
	if (!result.success) {
		result.errors.push('No loans found in this timeline export.');
	}

	return result;
}
