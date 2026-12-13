import assert from 'node:assert/strict';
import test from 'node:test';

import { get } from 'svelte/store';

import { createSlideOptionsStore } from '#lib/stores/slideOptions.store.ts';
import {
	STICKER_LIBRARY,
	STICKER_SIZE,
	clampSticker,
	nextPosition,
	normalizeAngle,
	snapAngle,
	stickerBox
} from '#lib/utils/slides/stickers.ts';

const at = (overrides = {}) => ({ id: 's', src: 'x', x: 0.5, y: 0.5, size: 0.2, aspect: 1, rotation: 0, ...overrides });

test('the built-in set has unique ids and readable SVG data URLs', () => {
	assert.ok(STICKER_LIBRARY.length >= 12);
	assert.equal(new Set(STICKER_LIBRARY.map((s) => s.id)).size, STICKER_LIBRARY.length);
	for (const item of STICKER_LIBRARY) {
		assert.match(item.src, /^data:image\/svg\+xml,/);
		const svg = decodeURIComponent(item.src.slice('data:image/svg+xml,'.length));
		assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 120 120">/, item.id);
		assert.ok(!svg.includes('NaN') && !svg.includes('undefined'), item.id);
	}
});

test('a sticker box is centered on its spot and never stretched', () => {
	assert.deepEqual(stickerBox(at(), 1080, 1920), { left: 432, top: 852, width: 216, height: 216 });
	const wide = stickerBox(at({ aspect: 2, x: 0, y: 1 }), 1080, 1080);
	assert.deepEqual(wide, { left: -108, top: 1026, width: 216, height: 108 });
});

test('positions and sizes stay in range', () => {
	const clamped = clampSticker(at({ x: -1, y: 3, size: 5, rotation: 400 }));
	assert.deepEqual([clamped.x, clamped.y, clamped.size, clamped.rotation], [0, 1, STICKER_SIZE.max, 180]);
});

test('new stickers step away from each other, then start over', () => {
	assert.notDeepEqual(nextPosition(0), nextPosition(1));
	assert.deepEqual(nextPosition(0), nextPosition(6));
});

test('slide options: stickers are added, moved, raised and removed per slide', () => {
	const store = createSlideOptionsStore();
	const first = store.addSticker('authors', 'a.svg');
	const second = store.addSticker('authors', 'b.png', 2);
	store.addSticker('busiest', 'c.svg');

	let authors = get(store).stickers.authors!;
	assert.deepEqual(authors.map((s) => s.src), ['a.svg', 'b.png']);
	assert.equal(authors[1].aspect, 2);
	assert.notEqual(first, second);
	assert.equal(get(store).stickers.busiest!.length, 1);

	store.updateSticker('authors', first, { x: 0.1, y: 2, rotation: 15 });
	store.raiseSticker('authors', first);
	authors = get(store).stickers.authors!;
	assert.deepEqual(authors.map((s) => s.id), [second, first], 'raised to the top');
	assert.deepEqual([authors[1].x, authors[1].y, authors[1].rotation], [0.1, 1, 15]);

	store.removeSticker('authors', second);
	assert.deepEqual(get(store).stickers.authors!.map((s) => s.id), [first]);
	assert.equal(get(store).stickers.busiest!.length, 1, 'other slides untouched');
});

test('turning: angles wrap into -180…180 and snap when nearly straight', () => {
	assert.deepEqual([370, -190, 180, -180, 540].map(normalizeAngle), [10, 170, 180, 180, 180]);
	assert.equal(snapAngle(3), 0);
	assert.equal(snapAngle(-3.5), 0);
	assert.equal(snapAngle(87), 90);
	assert.equal(snapAngle(-178), 180);
	assert.equal(snapAngle(10), 10, 'a real tilt is kept');
	assert.equal(snapAngle(362), 0);
	assert.equal(snapAngle(365), 5, 'past the snap range');
});
