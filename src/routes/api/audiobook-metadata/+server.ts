import { json } from '@sveltejs/kit';
import { AudiobookLookupQuerySchema, type AudiobookLookupResult } from '#lib/schemas/index.ts';
import { AudibleUnavailableError, createAudibleLookup } from '#lib/server/audibleLookup.ts';
import type { RequestHandler } from './$types';

// Looks things up at request time; never prerendered.
export const prerender = false;

const lookup = createAudibleLookup();

/**
 * GET /api/audiobook-metadata?title=…&author=…&isbn=…&publisher=…
 *
 * Looks up one audiobook's length, narrators and genres on Audible, which
 * the browser can't query directly. Only these query values leave the
 * user's machine; the Libby export itself is never sent anywhere.
 *
 * 200 `{ match }` (null when nothing fits) · 400 bad query · 502 Audible unavailable
 */
export const GET: RequestHandler = async ({ url }) => {
	const raw = Object.fromEntries(
		['title', 'author', 'isbn', 'publisher'].flatMap((key) => {
			const value = url.searchParams.get(key);
			return value ? [[key, value]] : [];
		})
	);

	const query = AudiobookLookupQuerySchema.safeParse(raw);
	if (!query.success) {
		const message = query.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ');
		return json({ message }, { status: 400 });
	}

	try {
		const result: AudiobookLookupResult = { match: await lookup(query.data) };
		return json(result);
	} catch (error) {
		if (error instanceof AudibleUnavailableError) {
			return json({ message: error.message }, { status: 502 });
		}
		throw error;
	}
};
