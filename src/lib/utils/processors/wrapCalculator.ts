import type {
	AudiobookMetadata,
	Book,
	RankedName,
	WrapBook,
	WrapMonth,
	WrapStats
} from '#lib/schemas/index.ts';
import { normalizePerson, normalizeTitle, parseTitle } from '#lib/utils/metadata/editionMatch.ts';

/** A parsed book; timeline parsers also list every borrow, oldest first */
export type WrapInputBook = Book & { borrowDates?: Date[] };

export interface WrapOptions {
	/**
	 * Looked-up Audible metadata for a book, if any. It supplies length,
	 * narrators and genres; without it, the book's own fields are used.
	 */
	metadataFor?: (book: WrapInputBook) => AudiobookMetadata | null | undefined;
	/**
	 * When the wrap is made. In the wrap's own year, the current month and any
	 * later ones aren't over, so they can't be the quietest or count as empty.
	 * Omit to treat the year as complete.
	 */
	asOf?: Date;
}

/** Months of `year` that are over as of `asOf` (0–12) */
export function completeMonthsOf(year: number, asOf?: Date): number {
	if (!asOf || asOf.getFullYear() > year) return 12;
	if (asOf.getFullYear() < year) return 0;
	return asOf.getMonth();
}

/** Every year with at least one borrow, newest first */
export function wrapYears(books: WrapInputBook[]): number[] {
	const years = new Set(
		books.flatMap((book) =>
			(book.borrowDates?.length ? book.borrowDates : [book.checkoutDate]).map((date) => date.getFullYear())
		)
	);
	return [...years].sort((a, b) => b - a);
}

const TOP_COUNT = 5;
const COVERS_PER_NAME = 12;

/** Narrator credits that name no one in particular */
const GENERIC_NARRATOR = /^(full cast( full cast)?|various( narrators)?|uncredited|anonymous|unknown)$/i;

/** A book of the year, resolved against its metadata */
interface YearBook {
	firstBorrow: Date;
	/** Months (0–11) with at least one borrow this year */
	months: Set<number>;
	loans: number;
	author: string;
	narrators: string[];
	genres: string[];
	view: WrapBook;
	/** For one part of a split book ("Part 1 of 2"): the title and author shared by all its parts */
	partOf: string | null;
}

const byName = (a: string, b: string) => a.localeCompare(b, 'en', { sensitivity: 'base' });

/** Earlier first borrow, then title A–Z */
const byFirstBorrow = (a: YearBook, b: YearBook) =>
	a.firstBorrow.getTime() - b.firstBorrow.getTime() || byName(a.view.title, b.view.title);

function borrowsIn(book: WrapInputBook, year: number): Date[] {
	const dates = book.borrowDates?.length ? book.borrowDates : [book.checkoutDate];
	return dates
		.filter((date) => date.getFullYear() === year)
		.sort((a, b) => a.getTime() - b.getTime());
}

/** Unique, trimmed, non-empty names, in first-seen order */
function uniqueNames(names: Iterable<string>): string[] {
	const seen = new Map<string, string>();
	for (const raw of names) {
		const name = raw.trim().replace(/\s+/g, ' ');
		const key = name.toLowerCase();
		if (name && !seen.has(key)) seen.set(key, name);
	}
	return [...seen.values()];
}

function resolve(book: WrapInputBook, borrows: Date[], options: WrapOptions): YearBook {
	const meta = options.metadataFor?.(book) ?? null;

	const runtimeMinutes = meta?.runtimeMinutes ?? book.durationMinutes ?? null;
	const narrators = uniqueNames(meta?.narrators ?? book.narrators ?? []).filter(
		(name) => !GENERIC_NARRATOR.test(name)
	);
	// Genres are Audible's top-level categories: the first step of each category path
	const genres = uniqueNames(
		meta ? meta.genres.map((path) => path[0] ?? '') : book.genre ? [book.genre] : []
	);

	const { name, part } = parseTitle(book.title);
	const partOf = part !== null && name ? `${normalizeTitle(name)}|${normalizePerson(book.author)}` : null;

	return {
		firstBorrow: borrows[0],
		months: new Set(borrows.map((date) => date.getMonth())),
		loans: borrows.length,
		author: book.author.trim(),
		narrators,
		genres,
		partOf,
		view: {
			// A part is shown under the book's own title
			title: partOf ? name : book.title,
			author: book.author,
			coverUrl: book.coverUrl ?? meta?.coverUrl ?? null,
			coverColor: book.coverColor ?? null,
			runtimeMinutes,
			narrators
		}
	};
}

/**
 * Merges the parts of a split book ("Morning Star, Part 1 of 2" and "Part 2
 * of 2") into one book: Libby lends long audiobooks as separate parts, but
 * they are one story. The merged book has every part's borrows, narrators
 * and genres, the first part's cover, and the parts' lengths added up (the
 * parts whose length is known; null if none is).
 */
function mergeParts(books: YearBook[]): YearBook[] {
	const merged = new Map<string, YearBook>();
	const result: YearBook[] = [];

	for (const book of [...books].sort(byFirstBorrow)) {
		const into = book.partOf ? merged.get(book.partOf) : undefined;
		if (!into) {
			if (book.partOf) merged.set(book.partOf, book);
			result.push(book);
			continue;
		}

		const runtimes = [into.view.runtimeMinutes, book.view.runtimeMinutes].filter((n): n is number => n !== null);
		const narrators = uniqueNames([...into.narrators, ...book.narrators]);
		const combined: YearBook = {
			...into,
			months: new Set([...into.months, ...book.months]),
			loans: into.loans + book.loans,
			narrators,
			genres: uniqueNames([...into.genres, ...book.genres]),
			view: {
				...into.view,
				coverUrl: into.view.coverUrl ?? book.view.coverUrl,
				coverColor: into.view.coverColor ?? book.view.coverColor,
				runtimeMinutes: runtimes.length > 0 ? runtimes.reduce((sum, n) => sum + n, 0) : null,
				narrators
			}
		};
		merged.set(book.partOf!, combined);
		result[result.indexOf(into)] = combined;
	}
	return result;
}

/**
 * Ranks names by how many books they account for. Ties: higher count, then
 * name A–Z. Covers come from the earliest-borrowed books.
 */
function rank(books: YearBook[], namesOf: (book: YearBook) => string[]): RankedName[] {
	const groups = new Map<string, { name: string; books: YearBook[] }>();
	for (const book of books) {
		for (const name of namesOf(book)) {
			const key = name.toLowerCase();
			const group = groups.get(key) ?? { name, books: [] };
			group.books.push(book);
			groups.set(key, group);
		}
	}

	return [...groups.values()]
		.sort((a, b) => b.books.length - a.books.length || byName(a.name, b.name))
		.slice(0, TOP_COUNT)
		.map(({ name, books: grouped }) => ({
			name,
			bookCount: grouped.length,
			covers: grouped.slice(0, COVERS_PER_NAME).map((book) => book.view)
		}));
}

const KNOWN_AUTHOR = (author: string) => author !== '' && !/^unknown author$/i.test(author);

/**
 * Summarizes one year of borrowing for the wrap slides.
 *
 * See `WrapStatsSchema` for the counting rules. Dates are bucketed in the
 * runtime's local time zone, matching the wall-clock times Libby shows.
 *
 * @param books - parsed books, any years; only borrows in `year` count
 * @param year - calendar year to summarize
 */
export function calculateWrap(
	books: WrapInputBook[],
	year: number,
	options: WrapOptions = {}
): WrapStats {
	const yearBooks = mergeParts(
		books.flatMap((book) => {
			const borrows = borrowsIn(book, year);
			return borrows.length > 0 ? [resolve(book, borrows, options)] : [];
		})
	);

	// Longest/shortest: ties go to the earlier-borrowed book (sort is stable)
	const timed = yearBooks.filter((book) => book.view.runtimeMinutes !== null);
	const byLength = [...timed].sort((a, b) => b.view.runtimeMinutes! - a.view.runtimeMinutes!);
	const shortestFirst = [...timed].sort((a, b) => a.view.runtimeMinutes! - b.view.runtimeMinutes!);

	const months: WrapMonth[] = Array.from({ length: 12 }, (_, index) => ({
		month: index + 1,
		bookCount: yearBooks.filter((book) => book.months.has(index)).length
	}));
	const active = months.filter((month) => month.bookCount > 0);
	const completeMonthCount = completeMonthsOf(year, options.asOf);
	const completeActive = active.filter((month) => month.month <= completeMonthCount);
	// Earliest month wins ties: reduce keeps the first of equal counts
	const busiestMonth = active.reduce<WrapMonth | null>(
		(best, month) => (!best || month.bookCount > best.bookCount ? month : best),
		null
	);
	const quietestMonth =
		completeActive.length < 2
			? null
			: completeActive.reduce((best, month) => (month.bookCount < best.bookCount ? month : best));

	return {
		year,
		bookCount: yearBooks.length,
		loanCount: yearBooks.reduce((sum, book) => sum + book.loans, 0),
		totalRuntimeMinutes: timed.reduce((sum, book) => sum + book.view.runtimeMinutes!, 0),
		books: [...yearBooks].sort(byFirstBorrow).map((book) => book.view),

		topAuthors: rank(yearBooks, (book) => (KNOWN_AUTHOR(book.author) ? [book.author] : [])),
		topGenres: rank(yearBooks, (book) => book.genres),
		topNarrators: rank(yearBooks, (book) => book.narrators),

		longestBook: byLength[0]?.view ?? null,
		// Never the same book as the longest, even when lengths tie
		shortestBook: shortestFirst.find((book) => book !== byLength[0])?.view ?? null,

		months,
		busiestMonth,
		completeMonthCount,
		quietestMonth,
		emptyMonthCount: completeMonthCount - completeActive.length,

		coverage: {
			withRuntime: timed.length,
			withNarrators: yearBooks.filter((book) => book.narrators.length > 0).length,
			withGenres: yearBooks.filter((book) => book.genres.length > 0).length
		}
	};
}
