import assert from 'node:assert/strict';
import test from 'node:test';

import { get } from 'svelte/store';

import type { RankedName, WrapBook } from '#lib/schemas/index.ts';
import { createSlideOptionsStore } from '#lib/stores/slideOptions.store.ts';
import { coverIndexFor, coversFor, type CoverChoice } from '#lib/utils/slides/coverChoice.ts';

const cover = (title: string, author = 'A'): WrapBook => ({
	title,
	author,
	coverUrl: null,
	coverColor: null,
	runtimeMinutes: null,
	narrators: []
});
const ranked = (name: string, titles: string[]): RankedName => ({
	name,
	bookCount: titles.length,
	covers: titles.map((title) => cover(title))
});
const choice = (overrides: Partial<CoverChoice>): CoverChoice => ({ mode: 'first', seed: 0, picks: {}, ...overrides });

const items = [ranked('Ada Finch', ['A1', 'A2', 'A3']), ranked('Sam Hale', ['S1', 'S2']), ranked('Lone', ['L1'])];

test('first borrowed: each name shows its first cover', () => {
	assert.deepEqual(coversFor(items, choice({})).map((c) => c.title), ['A1', 'S1', 'L1']);
});

test('names without covers are left out', () => {
	assert.deepEqual(coversFor([ranked('Empty', []), ...items], choice({})).length, 3);
	assert.equal(coverIndexFor(ranked('Empty', []), choice({ mode: 'shuffle', seed: 3 })), -1);
});

test('shuffle: the same seed always gives the same covers', () => {
	for (let seed = 0; seed < 20; seed++) {
		const once = coversFor(items, choice({ mode: 'shuffle', seed })).map((c) => c.title);
		const again = coversFor(items, choice({ mode: 'shuffle', seed })).map((c) => c.title);
		assert.deepEqual(once, again);
	}
});

test('shuffle: different seeds reach every cover', () => {
	const seen = new Set<string>();
	for (let seed = 0; seed < 50; seed++) seen.add(coversFor(items, choice({ mode: 'shuffle', seed }))[0].title);
	assert.deepEqual([...seen].sort(), ['A1', 'A2', 'A3']);
});

test('shuffle: a book shared by two names is not shown twice when another is available', () => {
	const shared = [ranked('Fantasy', ['Shared', 'F2']), ranked('Romance', ['Shared', 'R2'])];
	for (let seed = 0; seed < 50; seed++) {
		const titles = coversFor(shared, choice({ mode: 'shuffle', seed })).map((c) => c.title);
		assert.equal(new Set(titles).size, 2, `seed ${seed}: ${titles}`);
	}
});

test('choose: shows the picked cover, matching names in any case', () => {
	const picks = { 'ada finch': 2, 'sam hale': 1 };
	assert.deepEqual(coversFor(items, choice({ mode: 'choose', picks })).map((c) => c.title), ['A3', 'S2', 'L1']);
});

test('choose: a pick that no longer fits falls back to the first cover', () => {
	assert.equal(coverIndexFor(items[1], choice({ mode: 'choose', picks: { 'sam hale': 9 } })), 0);
	assert.equal(coverIndexFor(items[1], choice({ mode: 'choose', picks: { 'sam hale': -1 } })), 0);
});

test('slide options: modes, reshuffles and picks are kept per slide', () => {
	const randoms = [0.25, 0.5, 0.75];
	const store = createSlideOptionsStore({ random: () => randoms.shift() ?? 0 });

	assert.equal(get(store).covers.authors.mode, 'first');

	store.setCoverMode('authors', 'shuffle');
	const firstSeed = get(store).covers.authors.seed;
	store.setCoverMode('authors', 'shuffle');
	assert.equal(get(store).covers.authors.seed, firstSeed, 'choosing the same mode again keeps the shuffle');

	store.reshuffle('authors');
	assert.notEqual(get(store).covers.authors.seed, firstSeed);

	store.pickCover('narrators', 'N. Reader', 2);
	const { covers } = get(store);
	assert.equal(covers.narrators.mode, 'choose');
	assert.deepEqual(covers.narrators.picks, { 'n. reader': 2 });
	assert.equal(covers.genres.mode, 'first', 'other slides are untouched');
	assert.equal(covers.authors.mode, 'shuffle');
});
