import { z } from 'zod';

/**
 * A year of Libby listening, summarized for the wrap slides:
 * top 5 authors, genres and narrators; longest and shortest book;
 * busiest and quietest month.
 *
 * Counting rules (applied by `calculateWrap`):
 * - A book belongs to a year when it was borrowed at least once that year,
 *   in the user's local time. Re-borrows of the same book count once.
 * - Rankings count distinct books, never loans.
 * - Ties break deterministically: higher count first, then name A–Z
 *   (books: earlier first borrow, then title A–Z; months: earlier month).
 */

/** Hex color such as "#2f4858", as Libby exports cover colors */
const HexColorSchema = z.string().regex(/^#[0-9a-f]{6}$/i);

/** One book as a slide shows it: enough to draw a cover and a caption */
export const WrapBookSchema = z.object({
	title: z.string(),
	author: z.string(),
	coverUrl: z.string().url().nullable(),
	/** Libby's dominant cover color: a backdrop while the image loads, or when it can't */
	coverColor: HexColorSchema.nullable(),
	runtimeMinutes: z.number().nonnegative().nullable(),
	narrators: z.array(z.string())
});
export type WrapBook = z.infer<typeof WrapBookSchema>;

/** An author, genre or narrator and how many of the year's books they account for */
export const RankedNameSchema = z.object({
	name: z.string(),
	bookCount: z.number().int().positive(),
	/** Covers of up to 12 of those books, earliest borrowed first: slide art the user can choose from */
	covers: z.array(WrapBookSchema).max(12)
});
export type RankedName = z.infer<typeof RankedNameSchema>;

/** Distinct books borrowed in one calendar month */
export const WrapMonthSchema = z.object({
	/** 1 = January … 12 = December */
	month: z.number().int().min(1).max(12),
	bookCount: z.number().int().nonnegative()
});
export type WrapMonth = z.infer<typeof WrapMonthSchema>;

/**
 * How many of the year's books have each kind of looked-up metadata, so slides
 * can say "of the 140 books with a known length" instead of overclaiming.
 */
export const WrapCoverageSchema = z.object({
	withRuntime: z.number().int().nonnegative(),
	withNarrators: z.number().int().nonnegative(),
	withGenres: z.number().int().nonnegative()
});
export type WrapCoverage = z.infer<typeof WrapCoverageSchema>;

export const WrapStatsSchema = z.object({
	year: z.number().int().min(2000).max(2100),

	/** Distinct books borrowed this year; the parts of a split book ("Part 1 of 2") count as one */
	bookCount: z.number().int().nonnegative(),
	/** Borrow events this year, re-borrows included */
	loanCount: z.number().int().nonnegative(),
	/** Sum of known runtimes: the length of what was borrowed, not proof of listening */
	totalRuntimeMinutes: z.number().nonnegative(),
	/** Every book of the year, earliest borrowed first, split parts merged: for pickers like "theme from a book" */
	books: z.array(WrapBookSchema),

	/** Up to 5 each */
	topAuthors: z.array(RankedNameSchema).max(5),
	/** Audible's top-level categories, e.g. "Science Fiction & Fantasy" */
	topGenres: z.array(RankedNameSchema).max(5),
	topNarrators: z.array(RankedNameSchema).max(5),

	/** Null when no book has a known length */
	longestBook: WrapBookSchema.nullable(),
	/** Null unless at least two books have a known length */
	shortestBook: WrapBookSchema.nullable(),

	/** Always 12 entries, January first */
	months: z.array(WrapMonthSchema).length(12),
	/** Month with the most books; null in an empty year */
	busiestMonth: WrapMonthSchema.nullable(),
	/**
	 * Months of the year that are over (12 for a past year; 11 on December 9).
	 * A month still in progress has its count in `months` but can't be the
	 * quietest or count as empty, so slides can say "so far".
	 */
	completeMonthCount: z.number().int().min(0).max(12),
	/**
	 * Complete month with the fewest books among those with at least one; null
	 * unless two or more complete months had books. Complete months with none
	 * are counted in `emptyMonthCount`.
	 */
	quietestMonth: WrapMonthSchema.nullable(),
	emptyMonthCount: z.number().int().min(0).max(12),

	coverage: WrapCoverageSchema
});
export type WrapStats = z.infer<typeof WrapStatsSchema>;
