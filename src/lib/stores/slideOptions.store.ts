import { writable } from 'svelte/store';

import {
	DEFAULT_COVER_CHOICE,
	pickKey,
	type CoverChoice,
	type CoverMode
} from '#lib/utils/slides/coverChoice.ts';
import type { TopSlideId } from '#lib/utils/slides/slideDeck.ts';

/**
 * How the user has set up their slides. Kept apart from the import so a new
 * year or a new export keeps these choices; they live in memory only.
 * Later options (a color theme, stickers) belong here too.
 */
export interface SlideOptions {
	covers: Readonly<Record<TopSlideId, CoverChoice>>;
}

export interface SlideOptionsStoreOptions {
	/** Injectable for tests; a number in [0, 1), like Math.random */
	random?: () => number;
}

export function createSlideOptionsStore(options: SlideOptionsStoreOptions = {}) {
	const random = options.random ?? Math.random;
	const newSeed = () => Math.floor(random() * 2 ** 32);
	const { subscribe, update } = writable<SlideOptions>({
		covers: { authors: DEFAULT_COVER_CHOICE, genres: DEFAULT_COVER_CHOICE, narrators: DEFAULT_COVER_CHOICE }
	});

	function updateCovers(id: TopSlideId, change: (choice: CoverChoice) => CoverChoice) {
		update((s) => ({ ...s, covers: { ...s.covers, [id]: change(s.covers[id]) } }));
	}

	return {
		subscribe,

		/** Switches a slide's cover mode; switching to shuffle starts from a fresh shuffle */
		setCoverMode(id: TopSlideId, mode: CoverMode) {
			updateCovers(id, (choice) =>
				choice.mode === mode ? choice : { ...choice, mode, seed: mode === 'shuffle' ? newSeed() : choice.seed }
			);
		},

		/** Picks new random covers for a slide */
		reshuffle(id: TopSlideId) {
			updateCovers(id, (choice) => ({ ...choice, mode: 'shuffle', seed: newSeed() }));
		},

		/** Shows the cover at `index` in a name's covers */
		pickCover(id: TopSlideId, name: string, index: number) {
			updateCovers(id, (choice) => ({ ...choice, mode: 'choose', picks: { ...choice.picks, [pickKey(name)]: index } }));
		}
	};
}

export type SlideOptionsStore = ReturnType<typeof createSlideOptionsStore>;

export const slideOptions = createSlideOptionsStore();
