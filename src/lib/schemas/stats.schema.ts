import { z } from 'zod';
import { BookSchema, BookFormatSchema } from './book.schema.ts';

/** Achievement rarity levels */
export const AchievementRaritySchema = z.enum(['common', 'uncommon', 'rare', 'legendary']);
export type AchievementRarity = z.infer<typeof AchievementRaritySchema>;

/** Achievement earned by the user */
export const AchievementSchema = z.object({
	/** Unique identifier */
	id: z.string(),

	/** Display title */
	title: z.string(),

	/** Description of how it was earned */
	description: z.string(),

	/** Icon identifier or emoji */
	icon: z.string(),

	/** Rarity level */
	rarity: AchievementRaritySchema,

	/** Optional: specific value that triggered it */
	value: z.union([z.number(), z.string()]).optional()
});

export type Achievement = z.infer<typeof AchievementSchema>;

/** Monthly reading breakdown */
export const MonthlyDataSchema = z.object({
	/** Month name (e.g., "January") */
	month: z.string(),

	/** Month number (1-12) */
	monthNumber: z.number().int().min(1).max(12),

	/** Total books borrowed this month */
	count: z.number().int().nonnegative(),

	/** Ebooks borrowed this month */
	ebooks: z.number().int().nonnegative(),

	/** Audiobooks borrowed this month */
	audiobooks: z.number().int().nonnegative()
});

export type MonthlyData = z.infer<typeof MonthlyDataSchema>;

/** Weekday reading pattern */
export const WeekdayDataSchema = z.object({
	/** Day name (e.g., "Monday") */
	day: z.string(),

	/** Day number (0-6, Sunday = 0) */
	dayNumber: z.number().int().min(0).max(6),

	/** Books borrowed on this weekday */
	count: z.number().int().nonnegative()
});

export type WeekdayData = z.infer<typeof WeekdayDataSchema>;

/** Author statistics */
export const AuthorStatSchema = z.object({
	/** Author name */
	name: z.string(),

	/** Number of books by this author */
	bookCount: z.number().int().positive(),

	/** Titles borrowed from this author */
	titles: z.array(z.string())
});

export type AuthorStat = z.infer<typeof AuthorStatSchema>;

/** Genre statistics */
export const GenreStatSchema = z.object({
	/** Genre name */
	genre: z.string(),

	/** Number of books in this genre */
	count: z.number().int().nonnegative(),

	/** Percentage of total books */
	percentage: z.number().min(0).max(100)
});

export type GenreStat = z.infer<typeof GenreStatSchema>;

/** Summary statistics */
export const SummaryStatsSchema = z.object({
	/** Total books borrowed */
	totalBooks: z.number().int().nonnegative(),

	/** Total ebooks borrowed */
	totalEbooks: z.number().int().nonnegative(),

	/** Total audiobooks borrowed */
	totalAudiobooks: z.number().int().nonnegative(),

	/** Total magazines borrowed */
	totalMagazines: z.number().int().nonnegative(),

	/** Estimated completion rate (based on borrow duration) */
	completionRate: z.number().min(0).max(100),

	/** User's preferred format */
	favoriteFormat: BookFormatSchema
});

export type SummaryStats = z.infer<typeof SummaryStatsSchema>;

/** Temporal/time-based statistics */
export const TemporalStatsSchema = z.object({
	/** Month with most borrowing activity */
	busiestMonth: z.string(),

	/** Longest consecutive days with activity */
	longestStreak: z.number().int().nonnegative(),

	/** Average books per month */
	averagePerMonth: z.number().nonnegative(),

	/** Monthly breakdown */
	monthlyBreakdown: z.array(MonthlyDataSchema),

	/** Weekday patterns */
	weekdayPattern: z.array(WeekdayDataSchema)
});

export type TemporalStats = z.infer<typeof TemporalStatsSchema>;

/** Content-related statistics */
export const ContentStatsSchema = z.object({
	/** Top authors by book count */
	topAuthors: z.array(AuthorStatSchema),

	/** Top genres by book count */
	topGenres: z.array(GenreStatSchema),

	/** Longest book borrowed */
	longestBook: BookSchema.nullable(),

	/** Shortest book borrowed */
	shortestBook: BookSchema.nullable(),

	/** Reading diversity score (0-100) */
	diversityScore: z.number().min(0).max(100)
});

export type ContentStats = z.infer<typeof ContentStatsSchema>;

/** Reading metrics */
export const ReadingMetricsSchema = z.object({
	/** Total pages read (ebooks) */
	totalPagesRead: z.number().int().nonnegative(),

	/** Total hours listened (audiobooks) */
	totalHoursListened: z.number().nonnegative(),

	/** Average book length */
	averageBookLength: z.number().nonnegative(),

	/** Estimated reading speed (pages per day) */
	estimatedReadingSpeed: z.number().nonnegative()
});

export type ReadingMetrics = z.infer<typeof ReadingMetricsSchema>;

/** Complete reading statistics for a year */
export const ReadingStatsSchema = z.object({
	/** The year these stats are for */
	year: z.number().int(),

	/** Summary statistics */
	summary: SummaryStatsSchema,

	/** Time-based statistics */
	temporal: TemporalStatsSchema,

	/** Content statistics */
	content: ContentStatsSchema,

	/** Reading metrics */
	reading: ReadingMetricsSchema,

	/** Achievements earned */
	achievements: z.array(AchievementSchema),

	/** Original books data */
	books: z.array(BookSchema)
});

export type ReadingStats = z.infer<typeof ReadingStatsSchema>;

/** Result of safe parsing */
export type SafeParseResult<T> =
	| { success: true; data: T }
	| { success: false; error: z.ZodError };

/**
 * Parse and validate reading stats from raw data
 */
export function parseReadingStats(data: unknown): SafeParseResult<ReadingStats> {
	return ReadingStatsSchema.safeParse(data);
}

/**
 * Validate reading stats and throw on error
 */
export function validateReadingStats(data: unknown): ReadingStats {
	return ReadingStatsSchema.parse(data);
}
