import assert from 'node:assert/strict';
import test from 'node:test';

import { formatHours, formatRuntime, monthName, plural } from '#lib/utils/format.ts';

test('display helpers', () => {
	assert.equal(monthName(1), 'January');
	assert.equal(monthName(12), 'December');
	assert.equal(plural(1, 'book'), '1 book');
	assert.equal(plural(1200, 'book'), '1,200 books');
	assert.equal(formatRuntime(45), '45 min');
	assert.equal(formatRuntime(120), '2 h');
	assert.equal(formatRuntime(725), '12 h 5 min');
	assert.equal(formatHours(90_029), '1,500');
});
