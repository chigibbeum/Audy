import { writable } from 'svelte/store';

import {
	DEFAULT_COVER_CHOICE,
	pickKey,
	type CoverChoice,
	type CoverMode
} from '#lib/utils/slides/coverChoice.ts';
import type { SlideId, TopSlideId } from '#lib/utils/slides/slideDeck.ts';
import {
	STICKER_SIZE,
	clampSticker,
	nextPosition,
	type PlacedSticker
} from '#lib/utils/slides/stickers.ts';
import { deriveColors, type CustomTheme } from '#lib/utils/slides/customTheme.ts';
import { DEFAULT_THEME_ID, themeById, type SlideColors, type SlideThemeId } from '#lib/utils/slides/themes.ts';

/**
 * How the user has set up their slides. Kept apart from the import so a new
 * year or a new export keeps these choices; they live in memory only.
 */
export interface SlideOptions {
	/** Color theme for every slide: a preset, or the user's own */
	theme: SlideThemeId | 'custom';
	/** The theme the user made, kept when they switch to a preset so they can switch back */
	custom: CustomTheme | null;
	covers: Readonly<Record<TopSlideId, CoverChoice>>;
	/** Stickers on each slide, bottom first */
	stickers: Readonly<Partial<Record<SlideId, readonly PlacedSticker[]>>>;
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
		covers: { authors: DEFAULT_COVER_CHOICE, genres: DEFAULT_COVER_CHOICE, narrators: DEFAULT_COVER_CHOICE },
		stickers: {}
	});
	let stickerCount = 0;

	function updateStickers(slide: SlideId, change: (stickers: readonly PlacedSticker[]) => PlacedSticker[]) {
		update((s) => ({ ...s, stickers: { ...s.stickers, [slide]: change(s.stickers[slide] ?? []) } }));
	}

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

		/** Adds a sticker to a slide, on top of the others; returns its id */
		addSticker(slide: SlideId, src: string, aspect = 1): string {
			const id = `sticker-${++stickerCount}`;
			updateStickers(slide, (stickers) => [
				...stickers,
				clampSticker({ id, src, aspect, size: STICKER_SIZE.default, rotation: 0, ...nextPosition(stickers.length) })
			]);
			return id;
		},

		/** Moves, resizes or turns a sticker */
		updateSticker(slide: SlideId, id: string, change: Partial<Pick<PlacedSticker, 'x' | 'y' | 'size' | 'rotation'>>) {
			updateStickers(slide, (stickers) =>
				stickers.map((sticker) => (sticker.id === id ? clampSticker({ ...sticker, ...change }) : sticker))
			);
		},

		/** Moves a sticker on top of the others on its slide */
		raiseSticker(slide: SlideId, id: string) {
			updateStickers(slide, (stickers) => {
				const sticker = stickers.find((item) => item.id === id);
				return sticker ? [...stickers.filter((item) => item !== sticker), sticker] : [...stickers];
			});
		},

		removeSticker(slide: SlideId, id: string) {
			updateStickers(slide, (stickers) => stickers.filter((sticker) => sticker.id !== id));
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
