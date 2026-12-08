import html2canvas from 'html2canvas';

/**
 * Export format configurations
 */
export interface ExportFormat {
	name: string;
	width: number;
	height: number;
	/** Description for UI */
	description: string;
	/** Aspect ratio label */
	aspectRatio: string;
}

export const EXPORT_FORMATS: Record<string, ExportFormat> = {
	twitter: {
		name: 'Twitter/X Card',
		width: 1200,
		height: 675,
		description: 'Optimized for Twitter/X posts',
		aspectRatio: '16:9'
	},
	instagram: {
		name: 'Instagram Story',
		width: 1080,
		height: 1920,
		description: 'Vertical format for Instagram Stories',
		aspectRatio: '9:16'
	},
	square: {
		name: 'Square',
		width: 1080,
		height: 1080,
		description: 'Square format for Instagram posts',
		aspectRatio: '1:1'
	},
	facebook: {
		name: 'Facebook Post',
		width: 1200,
		height: 630,
		description: 'Optimized for Facebook sharing',
		aspectRatio: '1.91:1'
	}
};

/**
 * Options for image export
 */
export interface ExportOptions {
	/** Export format key */
	format?: keyof typeof EXPORT_FORMATS;
	/** Custom width (overrides format) */
	width?: number;
	/** Custom height (overrides format) */
	height?: number;
	/** Background color */
	backgroundColor?: string;
	/** Image quality for JPEG (0-1) */
	quality?: number;
	/** Output type */
	type?: 'png' | 'jpeg' | 'webp';
	/** Scale factor for higher resolution */
	scale?: number;
	/** Filename without extension */
	filename?: string;
}

/**
 * Export result
 */
export interface ExportResult {
	/** Data URL of the generated image */
	dataUrl: string;
	/** Blob of the image */
	blob: Blob;
	/** Width of the exported image */
	width: number;
	/** Height of the exported image */
	height: number;
	/** Filename with extension */
	filename: string;
}

/**
 * Convert an HTML element to a canvas
 */
export async function elementToCanvas(
	element: HTMLElement,
	options: ExportOptions = {}
): Promise<HTMLCanvasElement> {
	const format = options.format ? EXPORT_FORMATS[options.format] : null;
	const width = options.width || format?.width || element.offsetWidth;
	const height = options.height || format?.height || element.offsetHeight;
	const scale = options.scale || 2; // Default 2x for retina displays

	const canvas = await html2canvas(element, {
		width,
		height,
		scale,
		backgroundColor: options.backgroundColor || '#ffffff',
		useCORS: true,
		allowTaint: false,
		logging: false,
		// Ensure fonts are loaded
		onclone: (clonedDoc) => {
			// Apply any necessary style fixes to cloned element
			const clonedElement = clonedDoc.body.querySelector('[data-export-root]');
			if (clonedElement) {
				(clonedElement as HTMLElement).style.transform = 'none';
				(clonedElement as HTMLElement).style.animation = 'none';
			}
		}
	});

	return canvas;
}

/**
 * Convert a canvas to a blob
 */
export async function canvasToBlob(
	canvas: HTMLCanvasElement,
	type: 'png' | 'jpeg' | 'webp' = 'png',
	quality: number = 0.92
): Promise<Blob> {
	return new Promise((resolve, reject) => {
		const mimeType = `image/${type}`;
		canvas.toBlob(
			(blob) => {
				if (blob) {
					resolve(blob);
				} else {
					reject(new Error('Failed to create blob from canvas'));
				}
			},
			mimeType,
			quality
		);
	});
}

/**
 * Export an HTML element to an image
 */
export async function exportToImage(
	element: HTMLElement,
	options: ExportOptions = {}
): Promise<ExportResult> {
	const format = options.format ? EXPORT_FORMATS[options.format] : null;
	const width = options.width || format?.width || element.offsetWidth;
	const height = options.height || format?.height || element.offsetHeight;
	const type = options.type || 'png';
	const quality = options.quality || 0.92;
	const filename = options.filename || `audy-${Date.now()}`;

	const canvas = await elementToCanvas(element, options);
	const blob = await canvasToBlob(canvas, type, quality);
	const dataUrl = canvas.toDataURL(`image/${type}`, quality);

	return {
		dataUrl,
		blob,
		width,
		height,
		filename: `${filename}.${type}`
	};
}

/**
 * Download an image blob
 */
export function downloadImage(result: ExportResult): void {
	const url = URL.createObjectURL(result.blob);
	const link = document.createElement('a');
	link.href = url;
	link.download = result.filename;
	document.body.appendChild(link);
	link.click();
	document.body.removeChild(link);
	URL.revokeObjectURL(url);
}

/**
 * Export and download an element as an image
 */
export async function exportAndDownload(
	element: HTMLElement,
	options: ExportOptions = {}
): Promise<ExportResult> {
	const result = await exportToImage(element, options);
	downloadImage(result);
	return result;
}

/**
 * Copy image to clipboard (where supported)
 */
export async function copyImageToClipboard(result: ExportResult): Promise<boolean> {
	if (!navigator.clipboard || !('write' in navigator.clipboard)) {
		console.warn('Clipboard API not supported');
		return false;
	}

	try {
		// Only PNG is widely supported for clipboard
		const pngBlob = result.blob.type === 'image/png'
			? result.blob
			: await fetch(result.dataUrl).then(r => r.blob());

		await navigator.clipboard.write([
			new ClipboardItem({
				'image/png': pngBlob
			})
		]);
		return true;
	} catch (error) {
		console.error('Failed to copy image to clipboard:', error);
		return false;
	}
}

/**
 * Share image using Web Share API (mobile)
 */
export async function shareImage(
	result: ExportResult,
	shareData?: { title?: string; text?: string }
): Promise<boolean> {
	if (!navigator.share || !navigator.canShare) {
		console.warn('Web Share API not supported');
		return false;
	}

	try {
		const file = new File([result.blob], result.filename, { type: result.blob.type });
		const data = {
			title: shareData?.title || 'My Audy Year in Review',
			text: shareData?.text || 'Check out my reading stats!',
			files: [file]
		};

		if (navigator.canShare(data)) {
			await navigator.share(data);
			return true;
		}
		return false;
	} catch (error) {
		if ((error as Error).name !== 'AbortError') {
			console.error('Failed to share image:', error);
		}
		return false;
	}
}
