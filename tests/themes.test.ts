import assert from 'node:assert/strict';
import test from 'node:test';

import { get } from 'svelte/store';

import { createSlideOptionsStore } from '#lib/stores/slideOptions.store.ts';
import { SLIDE_THEMES, contrastRatio, themeById, themeStyle } from '#lib/utils/slides/themes.ts';

test('contrast ratio matches known WCAG values', () => {
	assert.equal(contrastRatio('#000000', '#ffffff'), 21);
	assert.equal(contrastRatio('#777777', '#777777'), 1);
	assert.equal(contrastRatio('#ffffff', '#000000'), 21, 'order does not matter');
});

test('every theme keeps slide text readable (4.5:1 or better)', () => {
	for (const { name, colors } of SLIDE_THEMES) {
		for (const role of ['fg', 'muted', 'accent'] as const) {
			const ratio = contrastRatio(colors[role], colors.bg);
			assert.ok(ratio >= 4.5, `${name}: ${role} is ${ratio.toFixed(2)}:1 on the background`);
		}
	}
});

test('theme ids are unique, and the html2canvas-safe rgba syntax is used', () => {
	assert.equal(new Set(SLIDE_THEMES.map((t) => t.id)).size, SLIDE_THEMES.length);
	for (const { name, colors } of SLIDE_THEMES) {
		for (const role of ['glow', 'shadow'] as const) assert.match(colors[role], /^rgba\(\d+, \d+, \d+, [\d.]+\)$/, `${name}: ${role}`);
	}
});

test('themeStyle writes every slide variable; unknown ids fall back to the default', () => {
	const style = themeStyle(SLIDE_THEMES[0].colors);
	for (const name of ['bg', 'fg', 'muted', 'accent', 'bar', 'cover', 'glow', 'shadow']) assert.match(style, new RegExp(`--slide-${name}: `));
	assert.equal(themeById('nope').id, 'plum');
});

test('slide options: the theme starts as the default and can be changed', () => {
	const store = createSlideOptionsStore();
	assert.equal(get(store).theme, 'plum');
	store.setTheme('forest');
	assert.equal(get(store).theme, 'forest');
});
