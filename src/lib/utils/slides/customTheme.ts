import { contrastRatio, type SlideColors } from './themes.ts';

/**
 * Themes the user makes: from two colors they pick, or from a book's cover.
 * Everything here is plain color math, run on the user's computer: no
 * service sees their books. The rest of a theme's colors are worked out
 * from the background, and text colors are nudged until they read at 4.5:1.
 */

/** A theme the user made, as the colors they chose */
export interface CustomTheme {
	/** "#rrggbb" */
	bg: string;
	/** "#rrggbb", before any readability adjustment */
	accent: string;
	/** The book it came from, if any, to name it */
	bookTitle: string | null;
}

export const MIN_TEXT_CONTRAST = 4.5;

type Rgb = [number, number, number];
type Hsl = [number, number, number];

export const isHexColor = (value: string) => /^#[0-9a-f]{6}$/i.test(value);

function hexToRgb(hex: string): Rgb {
	return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)) as Rgb;
}

function rgbToHex(rgb: Rgb): string {
	return `#${rgb.map((c) => Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, '0')).join('')}`;
}

/** Hue 0–360, saturation and lightness 0–100 */
function rgbToHsl([r, g, b]: Rgb): Hsl {
	const [rn, gn, bn] = [r / 255, g / 255, b / 255];
	const max = Math.max(rn, gn, bn);
	const min = Math.min(rn, gn, bn);
	const l = (max + min) / 2;
	if (max === min) return [0, 0, l * 100];
	const d = max - min;
	const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
	const h =
		max === rn ? (gn - bn) / d + (gn < bn ? 6 : 0) : max === gn ? (bn - rn) / d + 2 : (rn - gn) / d + 4;
	return [h * 60, s * 100, l * 100];
}

function hslToRgb([h, s, l]: Hsl): Rgb {
	const hn = (((h % 360) + 360) % 360) / 360;
	const sn = Math.min(100, Math.max(0, s)) / 100;
	const ln = Math.min(100, Math.max(0, l)) / 100;
	if (sn === 0) return [ln * 255, ln * 255, ln * 255];
	const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
	const p = 2 * ln - q;
	const channel = (t: number) => {
		const tn = t < 0 ? t + 1 : t > 1 ? t - 1 : t;
		if (tn < 1 / 6) return p + (q - p) * 6 * tn;
		if (tn < 1 / 2) return q;
		if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
		return p;
	};
	return [channel(hn + 1 / 3) * 255, channel(hn) * 255, channel(hn - 1 / 3) * 255];
}

const hsl = (h: number, s: number, l: number) => rgbToHex(hslToRgb([h, s, l]));

/** `amount` of the way from color `a` to color `b` */
function mix(a: string, b: string, amount: number): string {
	const [ra, rb] = [hexToRgb(a), hexToRgb(b)];
	return rgbToHex(ra.map((c, i) => c + (rb[i] - c) * amount) as Rgb);
}

/** True when light text reads better than dark text on `bg` */
export const isDark = (bg: string) => contrastRatio(bg, '#ffffff') >= contrastRatio(bg, '#000000');

/**
 * `color`, lightened (on a dark background) or darkened (on a light one)
 * just enough to reach `min` contrast with `bg`, keeping its hue.
 */
export function ensureContrast(color: string, bg: string, min = MIN_TEXT_CONTRAST): string {
	if (contrastRatio(color, bg) >= min) return color;
	const [h, s, l] = rgbToHsl(hexToRgb(color));
	const step = isDark(bg) ? 1 : -1;
	for (let next = l + step; next >= 0 && next <= 100; next += step) {
		const candidate = hsl(h, s, next);
		if (contrastRatio(candidate, bg) >= min) return candidate;
	}
	return isDark(bg) ? '#ffffff' : '#000000';
}

/** A full slide theme from a background and an accent color */
export function deriveColors(bg: string, accent: string): SlideColors {
	const dark = isDark(bg);
	const [h, s] = rgbToHsl(hexToRgb(bg));
	const fg = ensureContrast(dark ? hsl(h, Math.min(s, 30), 96) : hsl(h, Math.min(s, 40), 12), bg, 7);
	const muted = ensureContrast(dark ? hsl(h, Math.min(s, 45), 82) : hsl(h, Math.min(s, 35), 32), bg);
	const [sr, sg, sb] = hexToRgb(hsl(h, Math.min(s, 50), 15));

	return {
		bg,
		fg,
		muted,
		accent: ensureContrast(accent, bg),
		bar: mix(bg, fg, 0.28),
		cover: mix(bg, fg, 0.12),
		// Comma syntax: html2canvas misreads "rgb(r g b / a)"
		glow: dark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.6)',
		shadow: dark ? 'rgba(0, 0, 0, 0.4)' : `rgba(${sr}, ${sg}, ${sb}, 0.25)`
	};
}

/** An accent that suits `bg` when a cover gives none: a bold color from across the color wheel */
export function companionAccent(bg: string): string {
	const [h, s] = rgbToHsl(hexToRgb(bg));
	return hsl(h + 150, Math.max(s, 55), isDark(bg) ? 70 : 38);
}

/** The colors a cover image is mostly made of */
export interface CoverPalette {
	/** Its most common color */
	dominant: string;
	/** A colorful one that stands apart from the dominant color, if the cover has one */
	accent: string | null;
}

/**
 * Finds a cover's main colors from its pixels (RGBA, as canvas
 * `getImageData` gives them). Colors are grouped into 4,096 buckets; the
 * accent is the bucket that best combines being common, colorful and far
 * from `against` (the slide background it will sit on; by default the
 * dominant color).
 */
export function paletteFromPixels(data: ArrayLike<number>, against?: string): CoverPalette | null {
	const buckets = new Map<number, { count: number; sum: Rgb }>();
	let total = 0;
	for (let i = 0; i + 3 < data.length; i += 4) {
		if (data[i + 3] < 128) continue;
		const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
		const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
		const bucket = buckets.get(key) ?? { count: 0, sum: [0, 0, 0] };
		bucket.count += 1;
		bucket.sum = [bucket.sum[0] + r, bucket.sum[1] + g, bucket.sum[2] + b];
		buckets.set(key, bucket);
		total += 1;
	}
	if (total === 0) return null;

	const colors = [...buckets.values()]
		.map(({ count, sum }) => ({ share: count / total, rgb: sum.map((c) => c / count) as Rgb }))
		.sort((a, b) => b.share - a.share);
	const dominant = colors[0].rgb;
	const base = against && isHexColor(against) ? hexToRgb(against) : dominant;

	let best: { score: number; rgb: Rgb } | null = null;
	for (const { share, rgb } of colors) {
		if (share < 0.01) break;
		const distance = Math.hypot(rgb[0] - base[0], rgb[1] - base[1], rgb[2] - base[2]);
		if (distance < 80) continue;
		const saturation = rgbToHsl(rgb)[1] / 100;
		const score = Math.sqrt(share) * (0.3 + saturation) * (distance / 441);
		if (!best || score > best.score) best = { score, rgb };
	}

	return { dominant: rgbToHex(dominant), accent: best ? rgbToHex(best.rgb) : null };
}

/**
 * A theme from a book: the background is Libby's cover color (or the cover
 * image's most common color), the accent the cover's standout color.
 * Null when there's nothing to go on.
 */
export function themeFromBook(
	book: { title: string; coverColor: string | null },
	palette: CoverPalette | null
): CustomTheme | null {
	const bg = book.coverColor ?? palette?.dominant ?? null;
	if (!bg) return null;
	return { bg, accent: palette?.accent ?? companionAccent(bg), bookTitle: book.title };
}
