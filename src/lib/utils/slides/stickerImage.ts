import { MAX_UPLOAD_PIXELS } from './stickers.ts';

/**
 * Turns an image the user added (a file or a paste) into a sticker: shrunk
 * to at most MAX_UPLOAD_PIXELS on its longest side, as a PNG data URL so
 * transparency is kept. It stays in this browser tab; nothing is uploaded.
 * Throws when the browser can't read the image.
 */
export async function prepareStickerImage(blob: Blob): Promise<{ src: string; aspect: number }> {
	const bitmap = await createImageBitmap(blob);
	try {
		const scale = Math.min(1, MAX_UPLOAD_PIXELS / Math.max(bitmap.width, bitmap.height));
		const width = Math.max(1, Math.round(bitmap.width * scale));
		const height = Math.max(1, Math.round(bitmap.height * scale));
		const canvas = document.createElement('canvas');
		canvas.width = width;
		canvas.height = height;
		const context = canvas.getContext('2d');
		if (!context) throw new Error('No canvas');
		context.drawImage(bitmap, 0, 0, width, height);
		return { src: canvas.toDataURL('image/png'), aspect: width / height };
	} finally {
		bitmap.close();
	}
}

/** Built-in stickers are drawn at this many pixels square: sharp at the largest sticker size */
const LIBRARY_PIXELS = 640;
const rasterized = new Map<string, Promise<string>>();

/**
 * A built-in (SVG) sticker as a PNG data URL. html2canvas, which draws the
 * downloaded slides, leaves SVG images out of a slide even though it draws
 * them on their own, while PNGs come through. Falls back to the SVG if the
 * browser can't draw it.
 */
export function rasterizeSticker(svgSrc: string): Promise<string> {
	let png = rasterized.get(svgSrc);
	if (!png) {
		png = (async () => {
			try {
				const image = new Image();
				image.src = svgSrc;
				await image.decode();
				const canvas = document.createElement('canvas');
				canvas.width = LIBRARY_PIXELS;
				canvas.height = LIBRARY_PIXELS;
				const context = canvas.getContext('2d');
				if (!context) return svgSrc;
				context.drawImage(image, 0, 0, LIBRARY_PIXELS, LIBRARY_PIXELS);
				return canvas.toDataURL('image/png');
			} catch {
				return svgSrc;
			}
		})();
		rasterized.set(svgSrc, png);
	}
	return png;
}
