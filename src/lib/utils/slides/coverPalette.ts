import { paletteFromPixels, type CoverPalette } from './customTheme.ts';

/** Small enough to be quick, big enough to keep a cover's main colors */
const SAMPLE_SIZE = 48;

/**
 * Reads a cover image's main colors in the browser. The image is fetched
 * like any cover on the page, straight from the cover host; nothing is sent
 * anywhere else. Null if the image can't be loaded or read (a host that
 * doesn't allow it, or no network).
 */
export async function loadCoverPalette(url: string, against?: string): Promise<CoverPalette | null> {
	try {
		const image = new Image();
		image.crossOrigin = 'anonymous';
		image.decoding = 'async';
		image.src = url;
		await image.decode();

		const canvas = document.createElement('canvas');
		canvas.width = SAMPLE_SIZE;
		canvas.height = SAMPLE_SIZE;
		const context = canvas.getContext('2d', { willReadFrequently: true });
		if (!context) return null;
		context.drawImage(image, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
		return paletteFromPixels(context.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data, against);
	} catch {
		return null;
	}
}
