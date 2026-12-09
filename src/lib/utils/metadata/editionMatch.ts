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
 * Comparable form of a title: drops a subtitle (after ":" or " - "), a
 * trailing parenthetical such as a series name, and a leading article.
 */
export function normalizeTitle(title: string): string {
	const main = title.split(/:|\s[-–—]\s|\(/)[0];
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
 * is not mistaken for "The Hobbit".
 */
export function titlesMatch(a: string, b: string): boolean {
	const x = normalizeTitle(a);
	return x !== '' && x === normalizeTitle(b);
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
