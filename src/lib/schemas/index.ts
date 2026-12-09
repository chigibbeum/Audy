// Book schemas and types (one Libby export row)
export {
	BookSchema,
	BookFormatSchema,
	CompletionStatusSchema,
	CompletionConfidenceSchema,
	CompletionSourceSchema,
	DataSourceSchema,
	LibbyExportSchema,
	parseBook,
	parseLibbyExport,
	validateBook,
	validateLibbyExport,
	type Book,
	type BookFormat,
	type CompletionStatus,
	type CompletionConfidence,
	type CompletionSource,
	type DataSource,
	type LibbyExport,
	type SafeParseResult
} from './book.schema.ts';

// Libby JSON timeline export
export {
	LibbyTimelineEntrySchema,
	LibbyTimelineExportSchema,
	type LibbyTimelineEntry,
	type LibbyTimelineExport
} from './libbyTimeline.schema.ts';

// Audiobook metadata lookup (length, narrators, genres)
export {
	AudibleProductSchema,
	AudibleSearchResponseSchema,
	AudiobookLookupQuerySchema,
	AudiobookLookupResultSchema,
	AudiobookMetadataSchema,
	MatchConfidenceSchema,
	type AudibleProduct,
	type AudiobookLookupQuery,
	type AudiobookLookupResult,
	type AudiobookMetadata,
	type MatchConfidence
} from './audiobookMetadata.schema.ts';

// Year stats schemas and types (to be reshaped into WrapStats in milestone 2)
export {
	AchievementRaritySchema,
	AchievementSchema,
	AuthorStatSchema,
	ContentStatsSchema,
	GenreStatSchema,
	MonthlyDataSchema,
	ReadingMetricsSchema,
	ReadingStatsSchema,
	SummaryStatsSchema,
	TemporalStatsSchema,
	WeekdayDataSchema,
	parseReadingStats,
	validateReadingStats,
	type Achievement,
	type AchievementRarity,
	type AuthorStat,
	type ContentStats,
	type GenreStat,
	type MonthlyData,
	type ReadingMetrics,
	type ReadingStats,
	type SummaryStats,
	type TemporalStats,
	type WeekdayData
} from './stats.schema.ts';
