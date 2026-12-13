import { writable } from 'svelte/store';

import {
	DEFAULT_COVER_CHOICE,
	pickKey,
	type CoverChoice,
	type CoverMode
} from '#lib/utils/slides/coverChoice.ts';
import type { TopSlideId } from '#lib/utils/slides/slideDeck.ts';
import { deriveColors, type CustomTheme } from '#lib/utils/slides/customTheme.ts';
import { DEFAULT_THEME_ID, themeById, type SlideColors, type SlideThemeId } from '#lib/utils/slides/themes.ts';

/**
 * How the user has set up their slides. Kept apart from the import so a new
 * year or a new export keeps these choices; they live in memory only.
 * Later options (stickers) belong here too.
 */
export interface SlideOptions {
	/** Color theme for every slide: a preset, or the user's own */
	theme: SlideThemeId | 'custom';
	/** The theme the user made, kept when they switch to a preset so they can switch back */
	custom: CustomTheme | null;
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
		theme: DEFAULT_THEME_ID,
		custom: null,
		covers: { authors: DEFAULT_COVER_CHOICE, genres: DEFAULT_COVER_CHOICE, narrators: DEFAULT_COVER_CHOICE }
	});

	function updateCovers(id: TopSlideId, change: (choice: CoverChoice) => CoverChoice) {
		update((s) => ({ ...s, covers: { ...s.covers, [id]: change(s.covers[id]) } }));
	}

	return {
		subscribe,

		/** Picks a preset, or the user's own theme if they've made one */
		setTheme(theme: SlideThemeId | 'custom') {
			update((s) => (theme === 'custom' && !s.custom ? s : { ...s, theme }));
		},

		/** Saves and uses the user's own theme */
		setCustomTheme(custom: CustomTheme) {
			update((s) => ({ ...s, theme: 'custom', custom }));
		},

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

/** The colors the slides use for the chosen theme */
export function slideColors(options: Pick<SlideOptions, 'theme' | 'custom'>): SlideColors {
	return options.theme === 'custom' && options.custom
		? deriveColors(options.custom.bg, options.custom.accent)
		: themeById(options.theme).colors;
}

export const slideOptions = createSlideOptionsStore();
