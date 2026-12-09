import type {
	AudibleProduct,
	AudiobookLookupQuery,
	AudiobookMetadata,
	MatchConfidence
} from '#lib/schemas/index.ts';

/**
 * Matching Libby loans to Audible catalog editions.
 *
 * A title search returns many editions (other narrators, abridgements,
 * dramatizations, translations) whose lengths differ widely, so picking the
 * wrong one skews "longest/shortest book". These helpers decide which
 * candidates are the same book and which edition fits best.
 */

/** Lowercase, strip accents and punctuation, collapse whitespace */
function simplify(value: string): string {
	return value
		.normalize('NFKD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/&/g, ' and ')
		.replace(/[^a-z0-9]+/g, ' ')
		.trim();
}

/**
 * "Part 1 of 2", "(1 of 2)", "[1 of 2]": one book split into several
 * downloads. Libby writes "Title, Part 1 of 2"; Audible writes
 * "Title (Part 1 of 2)" or "Title (1 of 2) [Dramatized Adaptation]".
 */
const PART_MARKER = /[,:]?\s*(?:\(|\[)?\s*(?:part\s+(\d+)(?:\s+of\s+\d+)?|(\d+)\s+of\s+\d+)\s*(?:\)|\])?/i;

/**
 * "Volume 3", "Vol. 3", "Vol 3": a numbered installment. Libby writes
 * "Title, Volume 3"; Audible writes "Title: Vol. 3" or "Title Vol. 3".
 */
const VOLUME_MARKER = /[,:]?\s*\b(?:volume|vol\.?)\s*(\d+)\b/i;

/** A title split into its name and any part or volume number */
export interface TitleParts {
	/** The title without part or volume markers, in its original spelling */
	name: string;
	part: number | null;
	volume: number | null;
}

/**
 * Splits a part number ("Part 1 of 2") and a volume number ("Vol. 3") off a
 * title, so "Morning Star, Part 1 of 2" and "Morning Star (Part 1 of 2)"
 * compare by name and part rather than by raw text.
 */
export function parseTitle(title: string): TitleParts {
	let name = title;
	let part: number | null = null;
	let volume: number | null = null;

	const partMatch = PART_MARKER.exec(name);
	if (partMatch) {
		part = Number(partMatch[1] ?? partMatch[2]);
		name = name.replace(partMatch[0], ' ');
	}
	const volumeMatch = VOLUME_MARKER.exec(name);
	if (volumeMatch) {
		volume = Number(volumeMatch[1]);
		name = name.replace(volumeMatch[0], ' ');
	}

	return { name: name.replace(/\s+/g, ' ').replace(/\s+([,:])/g, '$1').replace(/[\s,:]+$/, '').trim(), part, volume };
}

/**
 * Comparable form of a title's name: drops part and volume markers, a
 * subtitle (after ":" or " - "), a trailing parenthetical or bracket such as
 * a series name or "[Dramatized Adaptation]", and a leading article.
 */
export function normalizeTitle(title: string): string {
	const main = parseTitle(title).name.split(/:|\s[-–—]\s|\(|\[/)[0];
	return simplify(main).replace(/^(the|a|an) /, '');
}

/** Comparable form of a person's name: "J.R.R. Tolkien" and "J. R. R. Tolkien" agree */
export function normalizePerson(name: string): string {
	return simplify(name.split(/\s[—–-]\s/)[0]).replace(/ /g, '');
}

const PUBLISHER_NOISE = new Set([
	'inc',
	'llc',
	'ltd',
	'limited',
	'co',
	'corp',
	'corporation',
	'company',
	'media',
	'audio',
	'audiobooks',
	'publishing',
	'publishers',
	'books',
	'group',
	'digital',
	'studios',
	'the',
	'and'
]);

/** Comparable form of a publisher: "Tantor Media, Inc" and "Tantor Audio" agree */
export function normalizePublisher(publisher: string): string {
	return simplify(publisher)
		.split(' ')
		.filter((word) => word && !PUBLISHER_NOISE.has(word))
		.join(' ');
}

/**
 * True when two titles name the same book. Subtitles are already dropped by
 * `normalizeTitle`; the rest must match exactly, so "The Hobbit Companion"
 * is not mistaken for "The Hobbit". Part and volume numbers must agree too,
 * so "Vol. 3" never stands in for "Volume 1".
 */
export function titlesMatch(a: string, b: string): boolean {
	const x = normalizeTitle(a);
	if (x === '' || x !== normalizeTitle(b)) return false;
	const pa = parseTitle(a);
	const pb = parseTitle(b);
	return pa.part === pb.part && pa.volume === pb.volume;
}

/** Author names on a product, without contributors listed with a role (e.g. "— Translator") */
function productAuthors(product: AudibleProduct): string[] {
	return product.authors.map((author) => author.name).filter((name) => !/\s[—–]\s/.test(name));
}

/** True when the query author is one of the product's authors (same full name or same surname) */
export function authorsMatch(queryAuthor: string, product: AudibleProduct): boolean {
	const wanted = normalizePerson(queryAuthor);
	const wantedSurname = simplify(queryAuthor).split(' ').at(-1);
	return productAuthors(product).some(
		(name) => normalizePerson(name) === wanted || simplify(name).split(' ').at(-1) === wantedSurname
	);
}

function publishersMatch(queryPublisher: string | undefined, product: AudibleProduct): boolean {
	if (!queryPublisher || !product.publisher_name) return false;
	const a = normalizePublisher(queryPublisher);
	const b = normalizePublisher(product.publisher_name);
	return a !== '' && a === b;
}

const isAbridged = (product: AudibleProduct) => /abridged/i.test(product.format_type ?? '') && !/unabridged/i.test(product.format_type ?? '');

/**
 * Picks the Audible edition that best fits a Libby loan from title-search results.
 *
 * Candidates must share the title and (when given) the author. Among those, a
 * publisher match wins, then unabridged editions, then editions with a known
 * length; remaining ties keep Audible's relevance order.
 *
 * @returns the chosen product and how confident the match is, or null
 */
export function pickBestEdition(
	query: AudiobookLookupQuery,
	products: AudibleProduct[]
): { product: AudibleProduct; confidence: MatchConfidence } | null {
	let best: { product: AudibleProduct; score: number; publisher: boolean } | null = null;

	for (const product of products) {
		if (!titlesMatch(query.title, product.title)) continue;
		if (query.author && !authorsMatch(query.author, product)) continue;

		const publisher = publishersMatch(query.publisher, product);
		const score =
			(publisher ? 4 : 0) + (isAbridged(product) ? 0 : 2) + (product.runtime_length_min ? 1 : 0);

		if (!best || score > best.score) best = { product, score, publisher };
	}

	if (!best) return null;
	return { product: best.product, confidence: best.publisher ? 'publisher' : 'title' };
}

/** Largest cover image Audible offers for a product */
function largestImage(product: AudibleProduct): string | null {
	const sizes = Object.keys(product.product_images ?? {})
		.map(Number)
		.filter((size) => Number.isFinite(size))
		.sort((a, b) => b - a);
	return sizes.length > 0 ? product.product_images![String(sizes[0])] : null;
}

/** Converts an Audible product into Audy's normalized metadata */
export function toAudiobookMetadata(
	product: AudibleProduct,
	confidence: MatchConfidence
): AudiobookMetadata {
	return {
		asin: product.asin,
		title: product.title,
		authors: productAuthors(product),
		narrators: product.narrators.map((narrator) => narrator.name),
		runtimeMinutes: product.runtime_length_min ?? null,
		genres: (product.category_ladders ?? []).map(({ ladder }) => ladder.map((step) => step.name)),
		coverUrl: largestImage(product),
		publisher: product.publisher_name ?? null,
		abridged: isAbridged(product),
		confidence
	};
}
