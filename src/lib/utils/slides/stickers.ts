/**
 * Stickers: Audy's own bookish set, plus images the user adds. A placed
 * sticker is stored by where its center sits on the slide (as fractions of
 * the slide's width and height), so it lands in the same spot on story and
 * square slides.
 */

export interface PlacedSticker {
	id: string;
	/** Image URL: a built-in sticker, or a data URL of the user's own image (kept in memory only) */
	src: string;
	/** Center, 0–1 across the slide */
	x: number;
	/** Center, 0–1 down the slide */
	y: number;
	/** Width as a fraction of the slide's width */
	size: number;
	/** Width divided by height, so the PNG never stretches it */
	aspect: number;
	/** Degrees clockwise */
	rotation: number;
}

export const STICKER_SIZE = { min: 0.06, max: 0.6, default: 0.22 } as const;
export const STICKER_ROTATION = { min: -180, max: 180 } as const;

/** Uploaded images are shrunk to this many pixels on their longest side */
export const MAX_UPLOAD_PIXELS = 600;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** A sticker with its numbers kept in range */
export function clampSticker(sticker: PlacedSticker): PlacedSticker {
	return {
		...sticker,
		x: clamp(sticker.x, 0, 1),
		y: clamp(sticker.y, 0, 1),
		size: clamp(sticker.size, STICKER_SIZE.min, STICKER_SIZE.max),
		rotation: clamp(sticker.rotation, STICKER_ROTATION.min, STICKER_ROTATION.max)
	};
}

/** An angle in degrees, brought into -180…180 */
export function normalizeAngle(degrees: number): number {
	const turned = (((degrees + 180) % 360) + 360) % 360 - 180;
	return turned === -180 ? 180 : turned;
}

/** Turning snaps to straight (0°, 90°, 180°) when within this many degrees */
export const SNAP_DEGREES = 4;

/** `degrees`, normalized, and snapped to the nearest right angle when close to one */
export function snapAngle(degrees: number): number {
	const angle = normalizeAngle(degrees);
	const nearest = Math.round(angle / 90) * 90;
	return Math.abs(angle - nearest) <= SNAP_DEGREES ? normalizeAngle(nearest) : angle;
}

/**
 * Where the next sticker goes: the center, then stepping down and to the
 * right so new stickers don't hide each other.
 */
export function nextPosition(existing: number): { x: number; y: number } {
	const step = (existing % 6) * 0.05;
	return { x: 0.5 + step, y: 0.45 + step };
}

/** Where a sticker's box sits on a slide of `width` × `height` pixels */
export function stickerBox(sticker: PlacedSticker, width: number, height: number) {
	const w = sticker.size * width;
	const h = w / sticker.aspect;
	return { left: sticker.x * width - w / 2, top: sticker.y * height - h / 2, width: w, height: h };
}

// The built-in set. Each is drawn twice from the same shapes: a thick white
// outline underneath for the die-cut sticker look, then the art with a dark
// line on top. Shapes leave stroke unset so both layers can style it.

const INK = '#2b1d16';

function sticker(shapes: string, extra = ''): string {
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><g id="s">${shapes}</g></defs><use href="#s" stroke="#fff" stroke-width="12" stroke-linejoin="round" stroke-linecap="round"/><use href="#s" stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>${extra}</svg>`;
	return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** Points of a five-pointed star centered on (cx, cy) */
function star(cx: number, cy: number, r: number): string {
	return Array.from({ length: 10 }, (_, i) => {
		const radius = i % 2 === 0 ? r : r * 0.45;
		const angle = (Math.PI / 5) * i - Math.PI / 2;
		return `${(cx + radius * Math.cos(angle)).toFixed(1)},${(cy + radius * Math.sin(angle)).toFixed(1)}`;
	}).join(' ');
}

const label = (text: string, size: number, color: string) =>
	`<text x="60" y="${60 + size * 0.36}" text-anchor="middle" font-family="'Arial Black', Arial, sans-serif" font-weight="900" font-size="${size}" fill="${color}">${text}</text>`;

export interface LibrarySticker {
	id: string;
	name: string;
	src: string;
}

export const STICKER_LIBRARY: LibrarySticker[] = [
	{
		id: 'open-book',
		name: 'Open book',
		src: sticker(
			`<path d="M10 35V97C30 92 46 94 60 101C74 94 90 92 110 97V35Z" fill="#b3341f"/>
			<path d="M60 36C46 28 28 27 14 31V91C28 87 46 88 60 96Z" fill="#fffaf0"/>
			<path d="M60 36C74 28 92 27 106 31V91C92 87 74 88 60 96Z" fill="#fffaf0"/>
			<path d="M24 46C34 44 44 45 52 49M24 58C34 56 44 57 52 61M24 70C34 68 44 69 52 73M68 49C76 45 86 44 96 46M68 61C76 57 86 56 96 58M68 73C76 69 86 68 96 70" fill="none"/>`
		)
	},
	{
		id: 'book-stack',
		name: 'Stack of books',
		src: sticker(
			`<rect x="16" y="80" width="88" height="20" rx="3" fill="#529ea8"/>
			<rect x="24" y="59" width="76" height="20" rx="3" fill="#e8c46a" transform="rotate(-4 62 69)"/>
			<rect x="18" y="37" width="82" height="20" rx="3" fill="#842d3c" transform="rotate(3 59 47)"/>
			<path d="M28 80V100M88 80V100M34 60V80M90 57V77M30 38V58M86 41V61" fill="none"/>`
		)
	},
	{
		id: 'headphones',
		name: 'Headphones',
		src: sticker(
			`<path d="M22 74V60A38 38 0 0 1 98 60V74H88V60A28 28 0 0 0 32 60V74Z" fill="#323232"/>
			<rect x="14" y="64" width="24" height="36" rx="10" fill="#e2525e"/>
			<rect x="82" y="64" width="24" height="36" rx="10" fill="#e2525e"/>`
		)
	},
	{
		id: 'earbuds',
		name: 'Earbuds',
		src: sticker(
			`<g transform="rotate(-18 38 62)">
				<ellipse cx="50" cy="42" rx="9" ry="11" fill="#c9c4d6"/>
				<rect x="31" y="58" width="14" height="44" rx="7" fill="#fffdf7"/>
				<circle cx="38" cy="48" r="17" fill="#fffdf7"/>
				<path d="M33 98H43" fill="none"/>
			</g>
			<g transform="rotate(16 78 70)">
				<ellipse cx="66" cy="50" rx="9" ry="11" fill="#c9c4d6"/>
				<rect x="71" y="66" width="14" height="42" rx="7" fill="#fffdf7"/>
				<circle cx="78" cy="56" r="17" fill="#fffdf7"/>
				<path d="M73 104H83" fill="none"/>
			</g>
			<ellipse cx="96" cy="30" rx="7" ry="5.5" fill="#e2525e" transform="rotate(-20 96 30)"/>
			<path d="M102 28V10L112 15" fill="none"/>`
		)
	},
	{
		id: 'coffee',
		name: 'Coffee mug',
		src: sticker(
			`<path d="M84 54H92A12 12 0 0 1 92 78H84V70H92A4 4 0 0 0 92 62H84Z" fill="#f8f5f2"/>
			<path d="M26 46H84V86A14 14 0 0 1 70 100H40A14 14 0 0 1 26 86Z" fill="#f8f5f2"/>
			<path d="M55 84C44 76 42 70 46 66C49 63 53 64 55 67C57 64 61 63 64 66C68 70 66 76 55 84Z" fill="#e2525e"/>
			<path d="M42 36C36 28 48 24 42 14M56 36C50 28 62 24 56 14M70 36C64 28 76 24 70 14" fill="none"/>`
		)
	},
	{
		id: 'bookmark',
		name: 'Bookmark',
		src: sticker(
			`<path d="M38 12H82V106L60 88L38 106Z" fill="#529ea8"/>
			<polygon points="${star(60, 46, 14)}" fill="#fffaf0"/>`
		)
	},
	{
		id: 'star',
		name: 'Star',
		src: sticker(`<polygon points="${star(60, 63, 50)}" fill="#e8c46a"/>`)
	},
	{
		id: 'heart',
		name: 'Heart',
		src: sticker(
			`<path d="M60 102C20 76 10 54 20 37C30 22 51 23 60 40C69 23 90 22 100 37C110 54 100 76 60 102Z" fill="#e2525e"/>`
		)
	},
	{
		id: 'sparkles',
		name: 'Sparkles',
		src: sticker(
			`<path d="M48 12C52 40 56 44 84 48C56 52 52 56 48 84C44 56 40 52 12 48C40 44 44 40 48 12Z" fill="#ffd36e"/>
			<path d="M88 64C90 78 92 80 106 82C92 84 90 86 88 100C86 86 84 84 70 82C84 80 86 78 88 64Z" fill="#f5a962"/>`
		)
	},
	{
		id: 'moon',
		name: 'Moon and stars',
		src: sticker(
			`<path d="M70 14A46 46 0 1 0 106 86A38 38 0 1 1 70 14Z" fill="#cdbde9"/>
			<polygon points="${star(92, 28, 9)}" fill="#ffd36e"/>
			<polygon points="${star(104, 54, 6)}" fill="#ffd36e"/>`
		)
	},
	{
		id: 'glasses',
		name: 'Reading glasses',
		src: sticker(
			`<circle cx="36" cy="64" r="21" fill="#cfe8ef"/>
			<circle cx="84" cy="64" r="21" fill="#cfe8ef"/>
			<path d="M56 60C58 53 62 53 64 60M15 60L7 48M105 60L113 48" fill="none"/>`
		)
	},
	{
		id: 'plant',
		name: 'Plant',
		src: sticker(
			`<path d="M60 78C52 56 54 30 60 14C66 30 68 56 60 78Z" fill="#7fa36f"/>
			<path d="M60 78C40 72 28 52 34 34C52 40 60 58 60 78Z" fill="#5f7d55"/>
			<path d="M60 78C80 72 92 52 86 34C68 40 60 58 60 78Z" fill="#5f7d55"/>
			<path d="M36 76H84L77 106H43Z" fill="#c27c0e"/>`
		)
	},
	{
		id: 'tbr',
		name: 'TBR badge',
		src: sticker(`<rect x="10" y="34" width="100" height="52" rx="26" fill="#842d3c"/>`, label('TBR', 30, '#fffaf0'))
	},
	{
		id: 'the-end',
		name: 'The End badge',
		src: sticker(`<rect x="6" y="38" width="108" height="44" rx="22" fill="#323232"/>`, label('THE END', 19, '#ffd36e'))
	},
	{
		id: 'five-stars',
		name: 'Five stars',
		src: sticker(
			`<rect x="6" y="40" width="108" height="40" rx="20" fill="#fffaf0"/>
			${[22, 41, 60, 79, 98].map((cx) => `<polygon points="${star(cx, 61, 9)}" fill="#e8c46a"/>`).join('')}`
		)
	}
];
