/**
 * Smart column detection for CSV/XLSX imports.
 * Analyzes column data to infer types and suggest mappings.
 */

/** Supported field types that we can detect */
export type FieldType =
	| 'title'
	| 'author'
	| 'format'
	| 'checkoutDate'
	| 'returnDate'
	| 'pages'
	| 'durationMinutes'
	| 'genre'
	| 'isbn'
	| 'library'
	| 'coverUrl'
	| 'unknown';

/** Detection confidence level */
export type ConfidenceLevel = 'high' | 'medium' | 'low' | 'none';

/** Column analysis result */
export interface ColumnAnalysis {
	/** Original column header */
	header: string;
	/** Detected field type */
	detectedType: FieldType;
	/** Confidence in the detection */
	confidence: ConfidenceLevel;
	/** Confidence score (0-1) */
	score: number;
	/** Why this type was suggested */
	reason: string;
	/** Sample values from the column */
	sampleValues: string[];
	/** Alternative type suggestions */
	alternatives: Array<{
		type: FieldType;
		score: number;
		reason: string;
	}>;
}

/** Column mapping result */
export interface ColumnMapping {
	/** Map of field type to column header */
	mapping: Partial<Record<FieldType, string>>;
	/** Analysis for each column */
	analyses: ColumnAnalysis[];
	/** Unmapped columns */
	unmappedColumns: string[];
	/** Missing required fields */
	missingRequired: FieldType[];
	/** Overall detection confidence */
	overallConfidence: ConfidenceLevel;
	/** Warnings about the mapping */
	warnings: string[];
}

/** Known column name patterns (lowercase) */
const COLUMN_NAME_PATTERNS: Record<FieldType, RegExp[]> = {
	title: [
		/^title$/i,
		/^book\s*title$/i,
		/^book\s*name$/i,
		/^name$/i,
		/^work$/i
	],
	author: [
		/^author$/i,
		/^authors$/i,
		/^creator$/i,
		/^by$/i,
		/^writer$/i,
		/^authored?\s*by$/i
	],
	format: [
		/^format$/i,
		/^type$/i,
		/^media\s*type$/i,
		/^media$/i,
		/^book\s*type$/i
	],
	checkoutDate: [
		/^checkout\s*date$/i,
		/^borrow\s*date$/i,
		/^date\s*borrowed$/i,
		/^checked\s*out$/i,
		/^activity\s*date$/i,
		/^timestamp$/i,
		/^date$/i,
		/^loan\s*date$/i,
		/^start\s*date$/i
	],
	returnDate: [
		/^return\s*date$/i,
		/^returned$/i,
		/^date\s*returned$/i,
		/^due\s*date$/i,
		/^end\s*date$/i,
		/^due$/i
	],
	pages: [
		/^pages$/i,
		/^page\s*count$/i,
		/^num\s*pages$/i,
		/^number\s*of\s*pages$/i,
		/^length$/i
	],
	durationMinutes: [
		/^duration$/i,
		/^duration\s*\(minutes?\)$/i,
		/^runtime$/i,
		/^time$/i,
		/^length\s*\(minutes?\)$/i,
		/^audio\s*length$/i,
		/^listening\s*time$/i
	],
	genre: [
		/^genre$/i,
		/^genres$/i,
		/^category$/i,
		/^categories$/i,
		/^subject$/i,
		/^subjects$/i,
		/^classification$/i
	],
	isbn: [
		/^isbn$/i,
		/^isbn[_-]?13$/i,
		/^isbn[_-]?10$/i,
		/^asin$/i,
		/^identifier$/i
	],
	library: [
		/^library$/i,
		/^library\s*name$/i,
		/^branch$/i,
		/^source$/i,
		/^lender$/i
	],
	coverUrl: [
		/^cover$/i,
		/^cover\s*url$/i,
		/^cover\s*image$/i,
		/^image$/i,
		/^thumbnail$/i,
		/^image\s*url$/i
	],
	unknown: []
};

/** Data pattern validators */
const DATA_PATTERNS: Record<FieldType, (values: string[]) => { matches: number; reason: string }> = {
	title: (values) => {
		// Titles are typically longer strings, often with capital letters
		const matches = values.filter((v) => {
			const trimmed = v.trim();
			return (
				trimmed.length > 3 &&
				trimmed.length < 300 &&
				/^[A-Z]/.test(trimmed) && // Starts with capital
				!/^\d+$/.test(trimmed) // Not just numbers
			);
		}).length;
		return {
			matches,
			reason: 'Values look like book titles (capitalized, moderate length)'
		};
	},

	author: (values) => {
		// Authors are names, often with format "First Last" or "Last, First"
		const matches = values.filter((v) => {
			const trimmed = v.trim();
			return (
				trimmed.length > 2 &&
				trimmed.length < 100 &&
				(/^[A-Z][a-z]+\s+[A-Z]/.test(trimmed) || // First Last
					/^[A-Z][a-z]+,\s*[A-Z]/.test(trimmed)) // Last, First
			);
		}).length;
		return {
			matches,
			reason: 'Values look like author names (name format detected)'
		};
	},

	format: (values) => {
		// Format values are from a small set: ebook, audiobook, magazine
		const formatKeywords = ['ebook', 'audiobook', 'audio', 'magazine', 'kindle', 'paperback', 'hardcover'];
		const matches = values.filter((v) => {
			const lower = v.toLowerCase().trim();
			return formatKeywords.some((k) => lower.includes(k));
		}).length;
		return {
			matches,
			reason: 'Values contain format keywords (ebook, audiobook, etc.)'
		};
	},

	checkoutDate: (values) => {
		// Dates in various formats
		const matches = values.filter((v) => isValidDateValue(v)).length;
		return {
			matches,
			reason: 'Values are parseable as dates'
		};
	},

	returnDate: (values) => {
		// Same as checkout date
		const matches = values.filter((v) => isValidDateValue(v)).length;
		return {
			matches,
			reason: 'Values are parseable as dates'
		};
	},

	pages: (values) => {
		// Page counts are small-medium integers (typically 1-2000)
		const matches = values.filter((v) => {
			const num = parseInt(v.trim(), 10);
			return !isNaN(num) && num > 0 && num < 5000;
		}).length;
		return {
			matches,
			reason: 'Values are small to medium integers (page count range)'
		};
	},

	durationMinutes: (values) => {
		// Duration in minutes - larger numbers than pages
		const matches = values.filter((v) => {
			const num = parseInt(v.trim(), 10);
			// Audiobooks typically 60-2000 minutes
			return !isNaN(num) && num > 30 && num < 3000;
		}).length;
		return {
			matches,
			reason: 'Values are in audiobook duration range (minutes)'
		};
	},

	genre: (values) => {
		// Genre values are typically short text categories
		const genreKeywords = [
			'fiction', 'nonfiction', 'mystery', 'romance', 'thriller', 'fantasy',
			'science', 'history', 'biography', 'horror', 'comedy', 'drama',
			'literary', 'young adult', 'children', 'self-help'
		];
		const matches = values.filter((v) => {
			const lower = v.toLowerCase().trim();
			return (
				lower.length > 2 &&
				lower.length < 50 &&
				genreKeywords.some((k) => lower.includes(k))
			);
		}).length;
		return {
			matches,
			reason: 'Values contain genre keywords'
		};
	},

	isbn: (values) => {
		// ISBN-10 or ISBN-13 format
		const matches = values.filter((v) => {
			const cleaned = v.replace(/[-\s]/g, '').trim();
			// ISBN-10 or ISBN-13
			return /^\d{10}$/.test(cleaned) || /^\d{13}$/.test(cleaned) || /^\d{9}X$/.test(cleaned);
		}).length;
		return {
			matches,
			reason: 'Values match ISBN format (10 or 13 digits)'
		};
	},

	library: (values) => {
		// Library names - proper nouns, often with "Library", "Public", location names
		const libraryKeywords = ['library', 'public', 'county', 'city', 'municipal', 'branch'];
		const matches = values.filter((v) => {
			const lower = v.toLowerCase().trim();
			return libraryKeywords.some((k) => lower.includes(k));
		}).length;
		return {
			matches,
			reason: 'Values contain library-related keywords'
		};
	},

	coverUrl: (values) => {
		// URLs, specifically image URLs
		const matches = values.filter((v) => {
			const trimmed = v.trim().toLowerCase();
			return (
				(trimmed.startsWith('http://') || trimmed.startsWith('https://')) &&
				(trimmed.includes('.jpg') ||
					trimmed.includes('.jpeg') ||
					trimmed.includes('.png') ||
					trimmed.includes('.gif') ||
					trimmed.includes('image') ||
					trimmed.includes('cover'))
			);
		}).length;
		return {
			matches,
			reason: 'Values are image URLs'
		};
	},

	unknown: () => ({ matches: 0, reason: '' })
};

/**
 * Check if a value looks like a valid date
 */
function isValidDateValue(value: string): boolean {
	const trimmed = value.trim();
	if (!trimmed) return false;

	// ISO date format
	if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return true;

	// US format MM/DD/YYYY
	if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(trimmed)) return true;

	// European format DD/MM/YYYY
	if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(trimmed)) return true;

	// Libby format "Month DD, YYYY"
	if (/^[A-Za-z]+\s+\d{1,2},\s+\d{4}/.test(trimmed)) return true;

	// Try parsing as date
	const date = new Date(trimmed);
	return !isNaN(date.getTime()) && date.getFullYear() > 1900 && date.getFullYear() < 2100;
}

/**
 * Get confidence level from score
 */
function scoreToConfidence(score: number): ConfidenceLevel {
	if (score >= 0.8) return 'high';
	if (score >= 0.5) return 'medium';
	if (score >= 0.2) return 'low';
	return 'none';
}

/**
 * Analyze a single column
 */
function analyzeColumn(header: string, values: string[]): ColumnAnalysis {
	const normalizedHeader = header.toLowerCase().trim();
	const nonEmptyValues = values.filter((v) => v && v.trim() !== '');
	const sampleValues = nonEmptyValues.slice(0, 5);

	// First, check header name matches
	const headerMatches: Array<{ type: FieldType; score: number; reason: string }> = [];

	for (const [fieldType, patterns] of Object.entries(COLUMN_NAME_PATTERNS)) {
		if (fieldType === 'unknown') continue;

		for (const pattern of patterns) {
			if (pattern.test(normalizedHeader)) {
				headerMatches.push({
					type: fieldType as FieldType,
					score: 0.8, // High score for header match
					reason: `Header name matches pattern for ${fieldType}`
				});
				break;
			}
		}
	}

	// Then, analyze data patterns
	const dataMatches: Array<{ type: FieldType; score: number; reason: string }> = [];

	if (nonEmptyValues.length > 0) {
		for (const [fieldType, validator] of Object.entries(DATA_PATTERNS)) {
			if (fieldType === 'unknown') continue;

			const { matches, reason } = validator(nonEmptyValues);
			const matchRate = matches / nonEmptyValues.length;

			if (matchRate >= 0.3) {
				// At least 30% of values match the pattern
				dataMatches.push({
					type: fieldType as FieldType,
					score: matchRate * 0.7, // Data patterns are weighted less than headers
					reason
				});
			}
		}
	}

	// Combine scores - header matches are prioritized
	const allMatches = [...headerMatches, ...dataMatches];

	// Group by type and pick best score per type
	const typeScores = new Map<FieldType, { score: number; reason: string }>();

	for (const match of allMatches) {
		const existing = typeScores.get(match.type);
		if (!existing || match.score > existing.score) {
			// Boost score if both header and data match
			const hasHeaderMatch = headerMatches.some((h) => h.type === match.type);
			const hasDataMatch = dataMatches.some((d) => d.type === match.type);
			const boostedScore =
				hasHeaderMatch && hasDataMatch ? Math.min(match.score + 0.15, 1) : match.score;

			typeScores.set(match.type, {
				score: boostedScore,
				reason:
					hasHeaderMatch && hasDataMatch
						? `${match.reason} (header and data patterns match)`
						: match.reason
			});
		}
	}

	// Sort by score
	const sortedTypes = Array.from(typeScores.entries())
		.map(([type, { score, reason }]) => ({ type, score, reason }))
		.sort((a, b) => b.score - a.score);

	// Determine best match
	const bestMatch = sortedTypes[0];
	const detectedType: FieldType = bestMatch?.score >= 0.2 ? bestMatch.type : 'unknown';
	const score = bestMatch?.score || 0;

	return {
		header,
		detectedType,
		confidence: scoreToConfidence(score),
		score,
		reason: bestMatch?.reason || 'No pattern matches found',
		sampleValues,
		alternatives: sortedTypes.slice(1, 4) // Top 3 alternatives
	};
}

/**
 * Detect column mappings for a dataset
 */
export function detectColumnMappings(
	headers: string[],
	data: Array<Record<string, string>>
): ColumnMapping {
	// Get sample values for each column
	const columnValues = new Map<string, string[]>();

	for (const header of headers) {
		const values = data.slice(0, 50).map((row) => row[header] || ''); // Sample first 50 rows
		columnValues.set(header, values);
	}

	// Analyze each column
	const analyses: ColumnAnalysis[] = [];

	for (const header of headers) {
		const values = columnValues.get(header) || [];
		const analysis = analyzeColumn(header, values);
		analyses.push(analysis);
	}

	// Build mapping, resolving conflicts
	const mapping: Partial<Record<FieldType, string>> = {};
	const usedHeaders = new Set<string>();
	const warnings: string[] = [];

	// Sort by confidence to assign best matches first
	const sortedAnalyses = [...analyses].sort((a, b) => b.score - a.score);

	for (const analysis of sortedAnalyses) {
		if (analysis.detectedType === 'unknown') continue;
		if (usedHeaders.has(analysis.header)) continue;

		const existingMapping = mapping[analysis.detectedType];

		if (existingMapping) {
			// Conflict - another column already mapped to this type
			const existingAnalysis = analyses.find((a) => a.header === existingMapping);

			if (existingAnalysis && analysis.score > existingAnalysis.score) {
				// This one is better - swap
				warnings.push(
					`Column "${analysis.header}" is a better match for ${analysis.detectedType} ` +
						`than "${existingMapping}" (score: ${analysis.score.toFixed(2)} vs ${existingAnalysis.score.toFixed(2)})`
				);
				usedHeaders.delete(existingMapping);
				mapping[analysis.detectedType] = analysis.header;
				usedHeaders.add(analysis.header);
			}
		} else {
			mapping[analysis.detectedType] = analysis.header;
			usedHeaders.add(analysis.header);
		}
	}

	// Determine unmapped columns
	const unmappedColumns = headers.filter((h) => !usedHeaders.has(h));

	// Determine missing required fields
	const requiredFields: FieldType[] = ['title', 'checkoutDate'];
	const missingRequired = requiredFields.filter((f) => !mapping[f]);

	// Overall confidence
	const mappedAnalyses = analyses.filter((a) => mapping[a.detectedType] === a.header);
	const avgScore = mappedAnalyses.length > 0
		? mappedAnalyses.reduce((sum, a) => sum + a.score, 0) / mappedAnalyses.length
		: 0;
	const overallConfidence = scoreToConfidence(avgScore);

	if (missingRequired.length > 0) {
		warnings.push(`Missing required columns: ${missingRequired.join(', ')}`);
	}

	if (unmappedColumns.length > 0) {
		warnings.push(`Unmapped columns: ${unmappedColumns.join(', ')}`);
	}

	return {
		mapping,
		analyses,
		unmappedColumns,
		missingRequired,
		overallConfidence,
		warnings
	};
}

/**
 * Suggest field type for a user-provided column
 */
export function suggestFieldType(
	header: string,
	sampleValues: string[]
): Array<{ type: FieldType; confidence: ConfidenceLevel; reason: string }> {
	const analysis = analyzeColumn(header, sampleValues);

	const suggestions = [
		{
			type: analysis.detectedType,
			confidence: analysis.confidence,
			reason: analysis.reason
		},
		...analysis.alternatives.map((alt) => ({
			type: alt.type,
			confidence: scoreToConfidence(alt.score),
			reason: alt.reason
		}))
	];

	return suggestions.filter((s) => s.confidence !== 'none');
}

/**
 * Validate a user-provided mapping
 */
export function validateMapping(
	mapping: Partial<Record<FieldType, string>>,
	headers: string[]
): { valid: boolean; errors: string[]; warnings: string[] } {
	const errors: string[] = [];
	const warnings: string[] = [];

	// Check required fields
	if (!mapping.title) {
		errors.push('Title column is required');
	}
	if (!mapping.checkoutDate) {
		warnings.push('Checkout date column is recommended - will use current date as fallback');
	}

	// Check that mapped columns exist
	for (const [field, header] of Object.entries(mapping)) {
		if (header && !headers.includes(header)) {
			errors.push(`Column "${header}" for ${field} not found in data`);
		}
	}

	// Check for duplicate mappings
	const usedHeaders = Object.values(mapping).filter(Boolean);
	const duplicates = usedHeaders.filter((h, i) => usedHeaders.indexOf(h) !== i);
	if (duplicates.length > 0) {
		errors.push(`Column(s) mapped to multiple fields: ${[...new Set(duplicates)].join(', ')}`);
	}

	return {
		valid: errors.length === 0,
		errors,
		warnings
	};
}

/**
 * Get a human-readable field type label
 */
export function getFieldTypeLabel(type: FieldType): string {
	const labels: Record<FieldType, string> = {
		title: 'Title',
		author: 'Author',
		format: 'Format',
		checkoutDate: 'Checkout Date',
		returnDate: 'Return Date',
		pages: 'Page Count',
		durationMinutes: 'Duration (minutes)',
		genre: 'Genre',
		isbn: 'ISBN',
		library: 'Library',
		coverUrl: 'Cover Image URL',
		unknown: 'Unknown'
	};
	return labels[type];
}

/**
 * Check if a field is required
 */
export function isRequiredField(type: FieldType): boolean {
	return type === 'title';
}

/**
 * Check if a field is recommended
 */
export function isRecommendedField(type: FieldType): boolean {
	return ['title', 'author', 'checkoutDate', 'format'].includes(type);
}
