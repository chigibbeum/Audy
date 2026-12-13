<script lang="ts">
	import { validateFile, SUPPORTED_EXTENSIONS, MAX_FILE_SIZE } from '#lib/utils/validators/index.ts';

	interface Props {
		/** Called when a valid file is selected */
		onFileSelect?: (file: File) => void;
		/** Called with a readable message when the file is rejected */
		onError?: (message: string) => void;
		/** Disables the drop zone and shows a spinner while a file is processed */
		processing?: boolean;
		/** Additional CSS classes */
		class?: string;
	}

	let { onFileSelect, onError, processing = false, class: className = '' }: Props = $props();

	let isDragOver = $state(false);
	let isMobile = $state(false);
	let fileInput: HTMLInputElement;

	// Detect mobile on mount
	$effect.pre(() => {
		if (typeof window !== 'undefined') {
			isMobile = window.matchMedia('(max-width: 640px)').matches;
			const mobileQuery = window.matchMedia('(max-width: 640px)');
			const handleChange = (e: MediaQueryListEvent) => {
				isMobile = e.matches;
			};
			mobileQuery.addEventListener('change', handleChange);
			return () => mobileQuery.removeEventListener('change', handleChange);
		}
	});

	const acceptedTypes = SUPPORTED_EXTENSIONS.join(',');
	const maxSizeMB = MAX_FILE_SIZE / (1024 * 1024);

	function handleDragOver(event: DragEvent) {
		event.preventDefault();
		isDragOver = true;
	}

	function handleDragLeave(event: DragEvent) {
		event.preventDefault();
		isDragOver = false;
	}

	function handleDrop(event: DragEvent) {
		event.preventDefault();
		isDragOver = false;

		const files = event.dataTransfer?.files;
		if (files && files.length > 0) {
			processFile(files[0]);
		}
	}

	function handleFileInput(event: Event) {
		const target = event.target as HTMLInputElement;
		const files = target.files;
		if (files && files.length > 0) {
			processFile(files[0]);
		}
	}

	function processFile(file: File) {
		// Validate the file
		const validation = validateFile(file);

		if (!validation.valid) {
			onError?.(validation.errors.join('. '));
			return;
		}

		onFileSelect?.(file);
	}

	function openFilePicker() {
		if (processing) return;
		fileInput?.click();
	}

	function handleKeyDown(event: KeyboardEvent) {
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			openFilePicker();
		}
	}
</script>

<div
	class="file-upload {className}"
	class:drag-over={isDragOver}
	class:disabled={processing}
	role="button"
	tabindex="0"
	aria-disabled={processing}
	ondragover={handleDragOver}
	ondragleave={handleDragLeave}
	ondrop={handleDrop}
	onclick={openFilePicker}
	onkeydown={handleKeyDown}
	aria-label="Upload file"
>
	<input
		bind:this={fileInput}
		type="file"
		accept={acceptedTypes}
		onchange={handleFileInput}
		class="hidden"
		disabled={processing}
	/>

	<div class="upload-content">
		{#if processing}
			<div class="upload-icon processing">
				<svg class="animate-spin" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
					<circle cx="12" cy="12" r="10" stroke-opacity="0.25" />
					<path d="M12 2a10 10 0 0 1 10 10" stroke-linecap="round" />
				</svg>
			</div>
			<p class="upload-text">Processing...</p>
		{:else}
			<div class="upload-icon">
				<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
					<polyline points="17 8 12 3 7 8" />
					<line x1="12" y1="3" x2="12" y2="15" />
				</svg>
			</div>
			<p class="upload-text">
				{#if isMobile}
					<strong>Tap to upload</strong>
				{:else}
					<strong>Click to upload</strong> or drag and drop
				{/if}
			</p>
			<p class="upload-hint">
				Libby timeline export, JSON or CSV (max {maxSizeMB}MB)
			</p>
		{/if}
	</div>
</div>

<style>
	.file-upload {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
		width: 100%;
		padding: 2rem;
		border: 2px dashed var(--color-warm-300);
		border-radius: 0.75rem;
		cursor: pointer;
		transition: all 0.2s;
		min-height: 200px;
		background: transparent;
	}

	.file-upload:hover {
		border-color: var(--color-primary-400);
		background: rgba(var(--color-primary-50-rgb, 255, 251, 235), 0.5);
	}

	.file-upload:focus {
		outline: none;
		box-shadow: 0 0 0 2px var(--color-primary-500), 0 0 0 4px white;
	}

	.file-upload.drag-over {
		border-color: var(--color-primary-500);
		background: var(--color-primary-50);
		transform: scale(1.02);
	}

	.file-upload.disabled {
		cursor: not-allowed;
		opacity: 0.6;
	}

	.file-upload.disabled:hover {
		border-color: var(--color-warm-300);
		background: transparent;
		transform: scale(1);
	}

	.upload-content {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
	}

	.upload-icon {
		margin-bottom: 1rem;
		color: var(--color-warm-400);
	}

	.upload-icon.processing {
		color: var(--color-primary-500);
	}

	.upload-text {
		font-size: 0.7438rem;
		color: var(--color-warm-600);
		margin-bottom: 0.25rem;
	}

	.upload-hint {
		font-size: 0.6375rem;
		color: var(--color-warm-400);
	}

	.hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		border: 0;
	}

	.animate-spin {
		animation: spin 1s linear infinite;
	}

	@keyframes spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	/* Mobile-optimized styles */
	@media (max-width: 640px) {
		.file-upload {
			min-height: 140px;
			padding: 1.5rem 1rem;
			border: none;
			background: var(--color-libby-maroon);
			color: white;
		}

		.file-upload:hover {
			border-color: var(--color-libby-maroon);
			background: var(--color-primary-900);
		}

		.file-upload:focus {
			box-shadow: 0 0 0 3px var(--color-primary-500), 0 0 0 6px white;
		}

		.file-upload.drag-over {
			background: var(--color-primary-900);
			transform: scale(1);
		}

		.upload-icon {
			color: white;
			margin-bottom: 0.75rem;
		}

		.upload-icon svg {
			width: 40px;
			height: 40px;
		}

		.upload-text {
			font-size: 0.85rem;
			color: white;
			font-weight: 600;
		}

		.upload-hint {
			font-size: 0.6375rem;
			color: rgba(255, 255, 255, 0.8);
		}
	}
</style>
