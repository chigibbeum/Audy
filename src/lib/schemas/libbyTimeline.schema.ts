import { z } from 'zod';

/**
 * Libby's JSON timeline export (Timeline → Export → JSON).
 *
 * Shape observed in a real export (`version: 1`). It carries more than the CSV
 * export of the same data: the item format (`cover.format`), a stable
 * `title.titleId`, and exact timestamps in epoch milliseconds (the CSV has
 * time-zone-less wall-clock strings and no format column).
 *
 * Only fields Audy reads are required. Unknown keys are ignored so a newer
 * export with extra fields still parses.
 */

const optionalText = z.string().trim().optional();

/** One activity row in the timeline */
export const LibbyTimelineEntrySchema = z.object({
	cover: z
		.object({
			url: z.string().optional(),
			/** e.g. "audiobook", "ebook" */
			format: optionalText,
			color: optionalText
		})
		.optional(),
	title: z.object({
		text: z.string().trim().min(1, 'Title is required'),
		/** Stable Libby title ID; distinguishes editions with the same name */
		titleId: optionalText,
		url: z.string().optional()
	}),
	author: optionalText,
	publisher: optionalText,
	isbn: optionalText,
	/** Epoch milliseconds */
	timestamp: z.number().int().positive(),
	/** e.g. "Borrowed" */
	activity: z.string().trim(),
	/** e.g. " 21 days " for a loan; absent on some entries */
	details: optionalText,
	library: z
		.object({
			text: optionalText,
			key: optionalText,
			url: z.string().optional()
		})
		.optional()
});
export type LibbyTimelineEntry = z.infer<typeof LibbyTimelineEntrySchema>;

/**
 * The export envelope. Entries are validated one by one by the parser so a
 * single malformed entry becomes a warning, not a failed import.
 */
export const LibbyTimelineExportSchema = z.object({
	version: z.number().int().optional(),
	timeline: z.array(z.unknown())
});
export type LibbyTimelineExport = z.infer<typeof LibbyTimelineExportSchema>;
