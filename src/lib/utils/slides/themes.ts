/**
 * Color themes for the wrap slides. Every slide draws its colors from the
 * `--slide-*` variables, so a theme is just a full set of them, applied to
 * the slide element (and so to the downloaded PNG too).
 *
 * Names are Audy's own: themes may echo the feel of reading apps or books,
 * but never use their names.
 */

/** Every color a slide uses, by CSS variable (`--slide-<name>`) */
export interface SlideColors {
	/** Slide background */
	bg: string;
	/** Main text */
	fg: string;
	/** Secondary text: counts, captions, footer */
	muted: string;
	/** Highlights: ranks, headline numbers, the highlighted month */
	accent: string;
	/** Month bars that aren't highlighted */
	bar: string;
	/** Cover tile backdrop when a book has no cover color */
	cover: string;
	/** Soft light in the top corner; rgba() with commas, which html2canvas reads */
	glow: string;
	/** Cover shadows; rgba() with commas */
	shadow: string;
}

export interface SlideTheme {
	id: string;
	name: string;
	colors: SlideColors;
}

export const SLIDE_THEMES = [
	{
		id: 'plum',
		name: 'Library Plum',
		colors: {
			bg: '#40121b',
			fg: '#f8f5f2',
			muted: '#f9d0d7',
			accent: '#9ad0d8',
			bar: '#ec7a8f',
			cover: '#742a38',
			glow: 'rgba(255, 255, 255, 0.08)',
			shadow: 'rgba(0, 0, 0, 0.35)'
		}
	},
	{
		id: 'nook',
		name: 'Reading Nook',
		colors: {
			bg: '#f4f1ea',
			fg: '#382110',
			muted: '#6b4f3a',
			accent: '#9a4a12',
			bar: '#d9c4a5',
			cover: '#e6dccb',
			glow: 'rgba(255, 255, 255, 0.6)',
			shadow: 'rgba(56, 33, 16, 0.25)'
		}
	},
	{
		id: 'twilight',
		name: 'Twilight',
		colors: {
			bg: '#2a1f3d',
			fg: '#f5f0fc',
			muted: '#cdbde9',
			accent: '#ffb38a',
			bar: '#7c63b8',
			cover: '#41305d',
			glow: 'rgba(255, 220, 240, 0.1)',
			shadow: 'rgba(0, 0, 0, 0.4)'
		}
	},
	{
		id: 'forest',
		name: 'Enchanted Forest',
		colors: {
			bg: '#1d2b22',
			fg: '#f1ead8',
			muted: '#bccdae',
			accent: '#e8c46a',
			bar: '#5f7d55',
			cover: '#2f4434',
			glow: 'rgba(232, 196, 106, 0.1)',
			shadow: 'rgba(0, 0, 0, 0.4)'
		}
	},
	{
		id: 'ocean',
		name: 'Deep Sea',
		colors: {
			bg: '#0f2a3a',
			fg: '#eef6f8',
			muted: '#a9cdd8',
			accent: '#f5a962',
			bar: '#3f7f99',
			cover: '#1c4257',
			glow: 'rgba(169, 205, 216, 0.1)',
			shadow: 'rgba(0, 0, 0, 0.4)'
		}
	},
	{
		id: 'sunlit',
		name: 'Sunlit Pages',
		colors: {
			bg: '#fbf3dc',
			fg: '#2b2118',
			muted: '#6b583f',
			accent: '#b3341f',
			bar: '#e5c98a',
			cover: '#efe2bf',
			glow: 'rgba(255, 255, 255, 0.7)',
			shadow: 'rgba(80, 50, 10, 0.25)'
		}
	}
] as const satisfies readonly SlideTheme[];

export type SlideThemeId = (typeof SLIDE_THEMES)[number]['id'];

export const DEFAULT_THEME_ID: SlideThemeId = 'plum';

export function themeById(id: string): SlideTheme {
	return SLIDE_THEMES.find((theme) => theme.id === id) ?? SLIDE_THEMES[0];
}

/** The theme as inline CSS variables, e.g. "--slide-bg: #40121b; …" */
export function themeStyle(theme: SlideTheme): string {
	return Object.entries(theme.colors)
		.map(([name, value]) => `--slide-${name}: ${value}`)
		.join('; ');
}

/** WCAG relative luminance of a "#rrggbb" color */
function luminance(hex: string): number {
	const channels = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255);
	const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two "#rrggbb" colors, from 1 to 21 */
export function contrastRatio(a: string, b: string): number {
	const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (light + 0.05) / (dark + 0.05);
}
