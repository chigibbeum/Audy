import assert from 'node:assert/strict';
import test from 'node:test';

import { BookSchema, parseBook } from '#lib/schemas/index.ts';
import { validateFile } from '#lib/utils/validators/index.ts';

test('#lib imports resolve and a Libby row parses into a Book', () => {
	const result = parseBook({
		title: 'Synthetic Title',
		author: 'Test Author',
		format: 'audiobook',
		checkoutDate: '2026-03-14',
		durationMinutes: 600
	});

	assert.equal(result.success, true);
	if (!result.success) return;
	assert.ok(result.data.checkoutDate instanceof Date);
	assert.equal(result.data.format, 'audiobook');
});

test('a row without a title is rejected', () => {
	assert.equal(BookSchema.safeParse({ author: 'No Title', checkoutDate: '2026-01-01' }).success, false);
});

test('only CSV uploads are accepted', () => {
	const csv = new File(['title,author\n'], 'libby.csv', { type: 'text/csv' });
	const xlsx = new File(['x'], 'libby.xlsx', {
		type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
	});

	assert.equal(validateFile(csv).valid, true);
	assert.equal(validateFile(xlsx).valid, false);
});
