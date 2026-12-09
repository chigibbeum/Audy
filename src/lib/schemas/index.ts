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
	AsinLookupQuerySchema,
	AudibleProductResponseSchema,
	AudibleProductSchema,
	AudibleSearchResponseSchema,
	AudiobookLookupQuerySchema,
	AudiobookLookupResultSchema,
	AudiobookMetadataSchema,
	MatchConfidenceSchema,
	type AsinLookupQuery,
	type AudibleProduct,
	type AudiobookLookupQuery,
	type AudiobookLookupResult,
	type AudiobookMetadata,
	type MatchConfidence
} from './audiobookMetadata.schema.ts';

// Year-end wrap stats
export {
	RankedNameSchema,
	WrapBookSchema,
	WrapCoverageSchema,
	WrapMonthSchema,
	WrapStatsSchema,
	type RankedName,
	type WrapBook,
	type WrapCoverage,
	type WrapMonth,
	type WrapStats
} from './wrap.schema.ts';
