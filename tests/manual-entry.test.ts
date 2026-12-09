import assert from 'node:assert/strict';
import test from 'node:test';

import { loadManual, MANUAL_STORAGE_KEY, parseAsin } from '#lib/utils/metadata/manualEntry.ts';

test('an ASIN is found in a bare ASIN or an Audible or Amazon link', () => {
	assert.equal(parseAsin(' b07cmgs56m '), 'B07CMGS56M');
	assert.equal(parseAsin('https://www.audible.com/pd/Morning-Star-Audiobook/B00I8VKP7I?ref=a&qid=1'), 'B00I8VKP7I');
	assert.equal(parseAsin('audible.co.uk/pd/B07BGZV7B7'), 'B07BGZV7B7');
	assert.equal(parseAsin('https://www.amazon.com/dp/B07CMGS56M/'), 'B07CMGS56M');
	assert.equal(parseAsin('https://www.audible.com/pd/Title?asin=B07CMGS56M'), 'B07CMGS56M');

	assert.equal(parseAsin(''), null);
	assert.equal(parseAsin('Morning Star'), null);
	assert.equal(parseAsin('https://example.com/pd/B07CMGS56M'), null, 'only Audible and Amazon links');
	assert.equal(parseAsin('https://www.audible.com/search?keywords=morning+star'), null);
});

test('saved details that are unreadable are ignored, not fatal', () => {
	const storageWith = (value: string | null) => ({ getItem: (key: string) => (key === MANUAL_STORAGE_KEY ? value : null) });

	assert.equal(loadManual(null).size, 0);
	assert.equal(loadManual(storageWith(null)).size, 0);
	assert.equal(loadManual(storageWith('{not json')).size, 0);
	assert.equal(loadManual(storageWith('{"k":{"title":"missing fields"}}')).size, 0);
	assert.equal(
		loadManual({
			getItem: () => {
				throw new Error('blocked');
			}
		}).size,
		0
	);
});
