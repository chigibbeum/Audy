import type { AudibleProduct } from '#lib/schemas/index.ts';

/**
 * Audible catalog products shaped like a real title search for "The Hobbit":
 * several editions of one book that differ in narrator, length, language and
 * publisher. Trimmed to the fields Audy reads.
 */
const ladder = (...names: string[]) => ({ ladder: names.map((name) => ({ name })) });

export const serkisEdition: AudibleProduct = {
	asin: '1705009050',
	title: 'The Hobbit',
	authors: [{ name: 'J. R. R. Tolkien' }],
	narrators: [{ name: 'Andy Serkis' }],
	publisher_name: 'Recorded Books',
	runtime_length_min: 625,
	format_type: 'unabridged',
	language: 'english',
	product_images: { '500': 'https://example.com/hobbit-serkis-500.jpg' },
	category_ladders: [ladder('Science Fiction & Fantasy', 'Fantasy'), ladder('Literature & Fiction', 'Classics')]
};

export const inglisEdition: AudibleProduct = {
	asin: 'B0099RKI5W',
	title: 'The Hobbit',
	authors: [{ name: 'J.R.R. Tolkien' }],
	narrators: [{ name: 'Rob Inglis' }],
	publisher_name: 'HarperAudio',
	runtime_length_min: 664,
	format_type: 'unabridged',
	language: 'english',
	product_images: { '500': 'https://example.com/hobbit-inglis-500.jpg', '1000': 'https://example.com/hobbit-inglis-1000.jpg' },
	category_ladders: [ladder("Children's Audiobooks", 'Science Fiction & Fantasy', 'Fantasy & Magic')]
};

export const germanEdition: AudibleProduct = {
	asin: 'B00TJF0K5W',
	title: 'Der Hobbit',
	authors: [{ name: 'J.R.R. Tolkien' }, { name: 'Wolfgang Krege — Translator' }],
	narrators: [{ name: 'Gert Heidenreich' }],
	publisher_name: 'der Hörverlag',
	runtime_length_min: 653,
	format_type: 'unabridged',
	language: 'german'
};

export const dramatization: AudibleProduct = {
	asin: 'B002VA91WK',
	title: 'The Hobbit (Dramatised)',
	authors: [{ name: 'J.R.R. Tolkien' }],
	narrators: [{ name: 'Full Cast' }],
	publisher_name: 'BBC Digital Audio',
	runtime_length_min: 222,
	format_type: 'abridged',
	language: 'english'
};

export const otherBook: AudibleProduct = {
	asin: 'B000OTHER1',
	title: 'The Hobbit Companion',
	authors: [{ name: 'Someone Else' }],
	narrators: [{ name: 'Another Reader' }],
	runtime_length_min: 300,
	format_type: 'unabridged'
};

/** Order Audible's relevance ranking might return them in */
export const hobbitSearch: AudibleProduct[] = [dramatization, serkisEdition, inglisEdition, germanEdition, otherBook];
