import { json } from '@sveltejs/kit';
import type { ZodError } from 'zod';
import {
	AsinLookupQuerySchema,
	AudiobookLookupQuerySchema,
	type AudiobookLookupResult,
	type AudiobookMetadata
} from '#lib/schemas/index.ts';
import { AudibleUnavailableError, createAudibleLookup, lookupAsin } from '#lib/server/audibleLookup.ts';
import type { RequestHandler } from './$types';

// Looks things up at request time; never prerendered.
export const prerender = false;

const lookup = createAudibleLookup();

const describe = (error: ZodError) =>
	error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ');

/**
 * GET /api/audiobook-metadata?title=…&author=…&isbn=…&publisher=…
 * GET /api/audiobook-metadata?asin=…
 *
 * Looks up one audiobook's length, narrators and genres on Audible, which
 * the browser can't query directly: by title and author, or by an ASIN the
 * user picked on Audible. Only these query values leave the user's machine;
 * the Libby export itself is never sent anywhere.
 *
 * 200 `{ match }` (null when nothing fits) · 400 bad query · 502 Audible unavailable
 */
export const GET: RequestHandler = async ({ url }) => {
	let find: () => Promise<AudiobookMetadata | null>;

	const asin = url.searchParams.get('asin');
	if (asin !== null) {
		const query = AsinLookupQuerySchema.safeParse({ asin });
		if (!query.success) return json({ message: describe(query.error) }, { status: 400 });
		find = () => lookupAsin(query.data.asin);
	} else {
		const raw = Object.fromEntries(
			['title', 'author', 'isbn', 'publisher'].flatMap((key) => {
				const value = url.searchParams.get(key);
				return value ? [[key, value]] : [];
			})
		);
		const query = AudiobookLookupQuerySchema.safeParse(raw);
		if (!query.success) return json({ message: describe(query.error) }, { status: 400 });
		find = () => lookup(query.data);
	}

	try {
		const result: AudiobookLookupResult = { match: await find() };
		return json(result);
	} catch (error) {
		if (error instanceof AudibleUnavailableError) {
			return json({ message: error.message }, { status: 502 });
		}
		throw error;
	}
};
