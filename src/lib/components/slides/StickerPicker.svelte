<script lang="ts">
	import { slideOptions } from '#lib/stores/slideOptions.store.ts';
	import type { SlideId } from '#lib/utils/slides/slideDeck.ts';
	import { prepareStickerImage, rasterizeSticker } from '#lib/utils/slides/stickerImage.ts';
	import { STICKER_LIBRARY, type PlacedSticker } from '#lib/utils/slides/stickers.ts';

	interface Props {
		slideId: SlideId;
		stickers: readonly PlacedSticker[];
		selectedId: string | null;
		onSelect: (id: string | null) => void;
	}

	let { slideId, stickers, selectedId, onSelect }: Props = $props();

	const selected = $derived(stickers.find((sticker) => sticker.id === selectedId) ?? null);
	let status = $state('');
	let fileInput = $state<HTMLInputElement>();

	function add(src: string, aspect = 1) {
		onSelect(slideOptions.addSticker(slideId, src, aspect));
	}

	/** Built-in stickers go on the slide as PNGs, so the download includes them */
	async function addFromLibrary(svgSrc: string) {
		const slide = slideId;
		onSelect(slideOptions.addSticker(slide, await rasterizeSticker(svgSrc)));
	}

	async function addImage(blob: Blob) {
		status = 'Adding your sticker…';
		try {
			const { src, aspect } = await prepareStickerImage(blob);
			add(src, aspect);
			status = 'Added. Drag it on the slide to place it.';
		} catch {
			status = 'Couldn’t read that image. Try a PNG, JPG, WebP or GIF.';
		}
	}

	async function onFiles(files: FileList | null) {
		for (const file of files ?? []) await addImage(file);
		if (fileInput) fileInput.value = '';
	}

	/** Pasting an image anywhere in the editor (not into a text field) adds it */
	function onPaste(event: ClipboardEvent) {
		if (event.target instanceof HTMLElement && event.target.closest('input[type="text"], textarea')) return;
		const image = [...(event.clipboardData?.items ?? [])].find((item) => item.type.startsWith('image/'));
		const file = image?.getAsFile();
		if (!file) return;
		event.preventDefault();
		void addImage(file);
	}

	function remove(id: string) {
		slideOptions.removeSticker(slideId, id);
		onSelect(null);
		status = 'Sticker removed.';
	}
</script>

<svelte:window onpaste={onPaste} />

<section class="stickers" aria-labelledby="stickers-heading">
	<h3 id="stickers-heading">Stickers on this slide</h3>

	<div class="tray" role="group" aria-label="Add a sticker">
		{#each STICKER_LIBRARY as item (item.id)}
			<button type="button" class="tray-item" title={item.name} aria-label="Add {item.name}" onclick={() => addFromLibrary(item.src)}>
				<img src={item.src} alt="" draggable="false" />
			</button>
		{/each}
	</div>

	<div class="own">
		<button type="button" class="pill" onclick={() => fileInput?.click()}>
			<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
				<path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" />
			</svg>
			Add your own
		</button>
		<span class="hint">or paste an image</span>
		<input
			bind:this={fileInput}
			class="visually-hidden"
			type="file"
			accept="image/*"
			multiple
			tabindex="-1"
			aria-hidden="true"
			onchange={(event) => onFiles(event.currentTarget.files)}
		/>
	</div>
	<p class="status" role="status">{status}</p>

	{#if selected}
		<div class="adjust">
			<p class="hint">
				Drag to move. Use <span class="chip" aria-hidden="true">↻</span> to turn and
				<span class="chip" aria-hidden="true">⤡</span> to resize, or pinch with two fingers.
			</p>
			<div class="actions">
				<button type="button" class="pill" onclick={() => slideOptions.raiseSticker(slideId, selected.id)}>Bring to front</button>
				<button type="button" class="pill danger" onclick={() => remove(selected.id)}>Remove</button>
			</div>
		</div>
	{:else if stickers.length > 0}
		<p class="hint">Tap a sticker on the slide to move, resize or turn it.</p>
	{/if}
</section>

<style>
	.stickers {
		display: grid;
		gap: 0.75rem;
	}

	h3 {
		margin: 0;
		font-size: 1rem;
		font-weight: 600;
	}

	.tray {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(3.25rem, 1fr));
		gap: 0.375rem;
	}

	.tray-item {
		aspect-ratio: 1;
		display: grid;
		place-items: center;
		padding: 0.25rem;
		border: 1.5px solid var(--color-primary-100);
		border-radius: 1rem;
		background: var(--color-warm-100);
		cursor: pointer;
		transition:
			transform 0.12s ease,
			border-color 0.12s ease;
	}

	.tray-item:hover {
		transform: scale(1.08) rotate(-3deg);
		border-color: var(--color-primary-300);
	}

	@media (prefers-reduced-motion: reduce) {
		.tray-item:hover {
			transform: none;
		}
	}

	.tray-item img {
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.own {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 0.75rem;
	}

	.pill {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		font: inherit;
		font-weight: 600;
		padding: 0.375rem 0.875rem;
		border: 1.5px solid var(--color-primary-200);
		border-radius: 999px;
		background: var(--color-surface);
		color: var(--color-primary-700);
		cursor: pointer;
	}

	.pill:hover {
		border-color: var(--color-primary-400);
		box-shadow: 0 2px 8px rgba(164, 40, 64, 0.12);
	}

	.danger {
		color: var(--color-error-700);
	}

	.adjust {
		display: grid;
		gap: 0.625rem;
		padding: 0.75rem 1rem;
		border: 1px solid var(--color-primary-200);
		border-radius: 1rem;
	}

	.chip {
		display: inline-grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 999px;
		background: var(--color-surface);
		box-shadow: 0 0 0 1.5px var(--color-primary-400);
		color: var(--color-ink);
		font-weight: 700;
		line-height: 1;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}

	.hint,
	.status {
		margin: 0;
		font-size: 0.875rem;
		color: var(--color-ink-soft);
	}

	.status:empty {
		display: none;
	}

	button:focus-visible,
	input:focus-visible {
		outline: 3px solid var(--color-focus);
		outline-offset: 2px;
	}

	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		margin: -1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
		border: 0;
	}
</style>
