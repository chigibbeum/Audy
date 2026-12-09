import assert from 'node:assert/strict';
import test from 'node:test';

import {
	authorsMatch,
	normalizePerson,
	normalizePublisher,
	parseTitle,
	pickBestEdition,
	titlesMatch,
	toAudiobookMetadata
} from '#lib/utils/metadata/editionMatch.ts';
import {
	dramatization,
	germanEdition,
	hobbitSearch,
	inglisEdition,
	serkisEdition
} from './fixtures/audible-products.ts';

test('names, titles and publishers normalize across spelling variants', () => {
	assert.equal(normalizePerson('J.R.R. Tolkien'), normalizePerson('J. R. R. Tolkien'));
	assert.equal(normalizePerson('Wolfgang Krege — Translator'), normalizePerson('Wolfgang Krege'));
	assert.equal(normalizePublisher('Tantor Media, Inc'), normalizePublisher('Tantor Audio'));
	assert.notEqual(normalizePublisher('Recorded Books'), normalizePublisher('HarperAudio'));

	assert.ok(titlesMatch('The Hobbit', 'Hobbit'));
	assert.ok(titlesMatch('The Hobbit: or There and Back Again', 'The Hobbit'));
	assert.ok(titlesMatch('The Hobbit (Dramatised)', 'The Hobbit'));
	assert.ok(titlesMatch('Café Stories', 'Cafe Stories'));
	assert.ok(!titlesMatch('The Hobbit', 'Der Hobbit'));
	assert.ok(!titlesMatch('The Hobbit', 'The Hobbitses'));
	assert.ok(!titlesMatch('The Hobbit', 'The Hobbit Companion'), 'a longer title is a different book');
});

test('part and volume numbers are split off titles in Libby and Audible spellings', () => {
	assert.deepEqual(parseTitle('Morning Star, Part 1 of 2'), { name: 'Morning Star', part: 1, volume: null });
	assert.deepEqual(parseTitle('Morning Star (Part 2 of 2) (Dramatized Adaptation)'), {
		name: 'Morning Star (Dramatized Adaptation)',
		part: 2,
		volume: null
	});
	assert.deepEqual(parseTitle('Shield of Sparrows (1 of 2) [Dramatized Adaptation]').part, 1);
	assert.deepEqual(parseTitle('The Unselected Journals of Emma M. Lion, Volume 8'), {
		name: 'The Unselected Journals of Emma M. Lion',
		part: null,
		volume: 8
	});
	assert.equal(parseTitle('The Unselected Journals of Emma M. Lion: Vol. 3').volume, 3);
	assert.equal(parseTitle('The Unselected Journals of Emma M. Lion Vol. 7').volume, 7);
	assert.deepEqual(parseTitle('The Hobbit'), { name: 'The Hobbit', part: null, volume: null });
	assert.deepEqual(parseTitle('Catch-22'), { name: 'Catch-22', part: null, volume: null });
	assert.equal(parseTitle('Partisans').part, null, '"Part" needs a number');
});

test('titles match only when part and volume numbers agree', () => {
	assert.ok(titlesMatch('Morning Star, Part 1 of 2', 'Morning Star (Part 1 of 2) (Dramatized Adaptation)'));
	assert.ok(titlesMatch('Shield of Sparrows, Part 2 of 2', 'Shield of Sparrows (2 of 2) [Dramatized Adaptation]'));
	assert.ok(!titlesMatch('Morning Star, Part 1 of 2', 'Morning Star (Part 2 of 2) (Dramatized Adaptation)'));
	assert.ok(!titlesMatch('Morning Star, Part 1 of 2', 'Morning Star'), 'a part is not the whole book');

	assert.ok(titlesMatch('The Unselected Journals of Emma M. Lion, Volume 3', 'The Unselected Journals of Emma M. Lion: Vol. 3'));
	assert.ok(titlesMatch('The Unselected Journals of Emma M. Lion, Volume 7', 'The Unselected Journals of Emma M. Lion Vol. 7'));
	assert.ok(!titlesMatch('The Unselected Journals of Emma M. Lion, Volume 1', 'The Unselected Journals of Emma M. Lion: Vol. 3'));
	assert.ok(!titlesMatch('The Unselected Journals of Emma M. Lion', 'The Unselected Journals of Emma M. Lion: Vol. 3'));
});

test('authors match on full name or surname, ignoring credited translators', () => {
	assert.ok(authorsMatch('J.R.R. Tolkien', serkisEdition));
	assert.ok(authorsMatch('Tolkien', serkisEdition));
	assert.ok(!authorsMatch('Wolfgang Krege', germanEdition), 'a translator is not an author');
	assert.ok(!authorsMatch('Ursula K. Le Guin', serkisEdition));
});

test('a publisher match picks that edition', () => {
	const result = pickBestEdition({ title: 'The Hobbit', author: 'J.R.R. Tolkien', publisher: 'HarperAudio, Inc' }, hobbitSearch);

	assert.equal(result?.product.asin, inglisEdition.asin);
	assert.equal(result?.confidence, 'publisher');
});

test('without a publisher match, an unabridged edition beats a higher-ranked dramatization', () => {
	const result = pickBestEdition({ title: 'The Hobbit', author: 'Tolkien', publisher: 'Unknown House' }, hobbitSearch);

	assert.equal(result?.product.asin, serkisEdition.asin, 'first unabridged edition in relevance order');
	assert.equal(result?.confidence, 'title');
	assert.notEqual(result?.product.asin, dramatization.asin);
});

test('no candidate shares the title and author: no match', () => {
	assert.equal(pickBestEdition({ title: 'The Hobbit', author: 'Someone Else' }, hobbitSearch), null);
	assert.equal(pickBestEdition({ title: 'A Different Book' }, hobbitSearch), null);
	assert.equal(pickBestEdition({ title: 'The Hobbit' }, []), null);
});

test('metadata keeps length, narrators, genre paths and the largest cover', () => {
	const metadata = toAudiobookMetadata(inglisEdition, 'isbn');

	assert.deepEqual(metadata, {
		asin: 'B0099RKI5W',
		title: 'The Hobbit',
		authors: ['J.R.R. Tolkien'],
		narrators: ['Rob Inglis'],
		runtimeMinutes: 664,
		genres: [["Children's Audiobooks", 'Science Fiction & Fantasy', 'Fantasy & Magic']],
		coverUrl: 'https://example.com/hobbit-inglis-1000.jpg',
		publisher: 'HarperAudio',
		abridged: false,
		confidence: 'isbn'
	});
	assert.deepEqual(toAudiobookMetadata(germanEdition, 'title').authors, ['J.R.R. Tolkien'], 'translator dropped');
	assert.equal(toAudiobookMetadata(dramatization, 'title').abridged, true);
	assert.equal(toAudiobookMetadata(germanEdition, 'title').coverUrl, null);
});
