import assert from 'node:assert/strict';
import test from 'node:test';

import { get } from 'svelte/store';

import { createSlideOptionsStore, slideColors } from '#lib/stores/slideOptions.store.ts';
import { calculateWrap, type WrapInputBook } from '#lib/utils/processors/wrapCalculator.ts';
import {
	companionAccent,
	deriveColors,
	ensureContrast,
	isHexColor,
	paletteFromPixels,
	themeFromBook
} from '#lib/utils/slides/customTheme.ts';
import { contrastRatio } from '#lib/utils/slides/themes.ts';

/** A seeded spread of colors, so failures are repeatable */
function colors(count: number): string[] {
	let seed = 7;
	const next = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
	return Array.from({ length: count }, () =>
		`#${[next(), next(), next()].map((c) => Math.floor(c * 256).toString(16).padStart(2, '0')).join('')}`
	);
}

test('derived themes keep all text readable on any background', () => {
	const backgrounds = [...colors(200), '#000000', '#ffffff', '#777777', '#ff0000', '#ffff00'];
	const accents = colors(200).reverse();
	backgrounds.forEach((bg, index) => {
		const theme = deriveColors(bg, accents[index % accents.length]);
		for (const role of ['fg', 'muted', 'accent'] as const) {
			assert.ok(isHexColor(theme[role]), `${bg}: ${role} is ${theme[role]}`);
			const ratio = contrastRatio(theme[role], bg);
			assert.ok(ratio >= 4.5, `${bg}: ${role} ${theme[role]} is ${ratio.toFixed(2)}:1`);
		}
		assert.match(theme.shadow, /^rgba\(\d+, \d+, \d+, [\d.]+\)$/);
	});
});

test('a readable accent is kept as is; an unreadable one keeps its hue', () => {
	assert.equal(ensureContrast('#ffb38a', '#2a1f3d'), '#ffb38a');
	const fixed = ensureContrast('#3a2a50', '#2a1f3d');
	assert.notEqual(fixed, '#3a2a50');
	assert.ok(contrastRatio(fixed, '#2a1f3d') >= 4.5);
});

test('dark backgrounds get light text, light backgrounds dark text', () => {
	assert.ok(contrastRatio(deriveColors('#101820', '#f5a962').fg, '#000000') > 15);
	assert.ok(contrastRatio(deriveColors('#fbf3dc', '#b3341f').fg, '#ffffff') > 12);
});

/** Pixels for a cover: `[color, how many pixels]` pairs */
function pixels(...runs: [[number, number, number], number][]): number[] {
	return runs.flatMap(([[r, g, b], count]) => Array.from({ length: count }, () => [r, g, b, 255]).flat());
}

test('palette: the most common color, and a colorful one that stands apart', () => {
	const cover = pixels(
		[[20, 30, 60], 700], // navy background
		[[24, 34, 66], 150], // nearly the same navy: not an accent
		[[200, 200, 200], 60], // gray title text
		[[240, 160, 40], 90] // orange illustration
	);
	const palette = paletteFromPixels(cover)!;
	assert.equal(palette.dominant, '#141e3c');
	assert.equal(palette.accent, '#f0a028', 'colorful beats gray');
});

test('palette: a one-color cover has no accent; transparent pixels are ignored', () => {
	assert.deepEqual(paletteFromPixels(pixels([[90, 20, 30], 100])), { dominant: '#5a141e', accent: null });
	assert.equal(paletteFromPixels([0, 0, 0, 0, 255, 255, 255, 0]), null);
});

test('palette: the accent is measured against the slide background when given', () => {
	const cover = pixels([[240, 240, 240], 600], [[180, 30, 40], 200], [[30, 60, 160], 200]);
	assert.equal(paletteFromPixels(cover, '#b41e28')!.accent, '#1e3ca0', 'the red is the background, so blue');
});

test('theme from a book: Libby color first, then the cover, else nothing', () => {
	const palette = { dominant: '#223344', accent: '#ffaa00' };
	assert.deepEqual(themeFromBook({ title: 'A', coverColor: '#5b4b8a' }, palette), {
		bg: '#5b4b8a',
		accent: '#ffaa00',
		bookTitle: 'A'
	});
	assert.equal(themeFromBook({ title: 'B', coverColor: null }, palette)!.bg, '#223344');
	assert.equal(themeFromBook({ title: 'C', coverColor: '#5b4b8a' }, null)!.accent, companionAccent('#5b4b8a'));
	assert.equal(themeFromBook({ title: 'D', coverColor: null }, null), null);
});

test('slide options: a custom theme is used, kept, and switched back to', () => {
	const store = createSlideOptionsStore();
	store.setTheme('custom');
	assert.equal(get(store).theme, 'plum', 'nothing to switch to before one is made');

	store.setCustomTheme({ bg: '#123456', accent: '#ffcc00', bookTitle: 'Night Train' });
	assert.equal(get(store).theme, 'custom');
	assert.equal(slideColors(get(store)).bg, '#123456');

	store.setTheme('ocean');
	assert.equal(slideColors(get(store)).bg, '#0f2a3a');
	assert.equal(get(store).custom?.bookTitle, 'Night Train', 'kept for later');
	store.setTheme('custom');
	assert.equal(slideColors(get(store)).bg, '#123456');
});

test('stats list every book of the year, earliest borrowed first', () => {
	const on = (month: number) => new Date(2026, month - 1, 15, 12);
	const book = (title: string, month: number): WrapInputBook => ({
		title,
		author: 'A',
		format: 'audiobook',
		checkoutDate: on(month),
		borrowDates: [on(month)]
	});
	const stats = calculateWrap([book('Later', 5), book('Earlier', 2), { ...book('Old', 3), checkoutDate: new Date(2025, 1, 1), borrowDates: [new Date(2025, 1, 1)] }], 2026);
	assert.deepEqual(stats.books.map((b) => b.title), ['Earlier', 'Later']);
});
