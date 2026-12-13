<script lang="ts">
	import { tick } from 'svelte';
	import type { WrapStats } from '#lib/schemas/index.ts';
	import { slideOptions } from '#lib/stores/slideOptions.store.ts';
	import { exportAndDownload } from '#lib/utils/export/imageExporter.ts';
	import { coversFor } from '#lib/utils/slides/coverChoice.ts';
	import {
		SLIDE_SIZES,
		buildSlides,
		describeSlide,
		slideFilename,
		type Slide,
		type SlideSize
	} from '#lib/utils/slides/slideDeck.ts';
	import CoverControls from './CoverControls.svelte';
	import LengthsSlide from './LengthsSlide.svelte';
	import MonthSlide from './MonthSlide.svelte';
	import SlideFrame from './SlideFrame.svelte';
	import TopListSlide from './TopListSlide.svelte';

	interface Props {
		stats: WrapStats;
	}

	let { stats }: Props = $props();

	const deck = $derived(buildSlides(stats));
	const slides = $derived(deck.slides);

	let index = $state(0);
	let size = $state<SlideSize>('story');
	let busy = $state(false);
	let status = $state('');
	let root = $state<HTMLElement>();
	let innerHeight = $state(800);

	// Keep the position valid when the slide list changes (new year, lookup results)
	const current = $derived(slides[Math.min(index, slides.length - 1)] as Slide | undefined);
	const position = $derived(current ? slides.indexOf(current) : 0);
	const dimensions = $derived(SLIDE_SIZES[size]);

	function go(to: number) {
		if (slides.length === 0) return;
		index = (to + slides.length) % slides.length;
		status = '';
	}

	function onKeydown(event: KeyboardEvent) {
		if (busy || (event.target instanceof HTMLElement && event.target.closest('select, input'))) return;
		if (event.key === 'ArrowRight') go(position + 1);
		else if (event.key === 'ArrowLeft') go(position - 1);
		else return;
		event.preventDefault();
	}

	/** Waits until every cover in the slide has loaded or failed, so the PNG isn't missing art */
	async function imagesSettled(element: HTMLElement) {
		const pending = [...element.querySelectorAll('img')].filter((img) => !img.complete);
		await Promise.all(
			pending.map(
				(img) =>
					new Promise<void>((resolve) => {
						img.addEventListener('load', () => resolve(), { once: true });
						img.addEventListener('error', () => resolve(), { once: true });
					})
			)
		);
	}

	async function exportCurrent() {
		if (!root || !current) return;
		// Fonts and covers must be in place, or the PNG falls back to system fonts and blank tiles
		await document.fonts.ready;
		await imagesSettled(root);
		await exportAndDownload(root, {
			width: dimensions.width,
			height: dimensions.height,
			scale: 1,
			backgroundColor: getComputedStyle(root).backgroundColor,
			filename: slideFilename(current, size)
		});
	}

	async function downloadOne() {
		if (busy || !current) return;
		busy = true;
		status = `Preparing “${current.title}”…`;
		try {
			await exportCurrent();
			status = `Downloaded “${current.title}”.`;
		} catch (error) {
			status = `Couldn't create the image: ${error instanceof Error ? error.message : 'unknown error'}.`;
		} finally {
			busy = false;
		}
	}

	async function downloadAll() {
		if (busy || slides.length === 0) return;
		busy = true;
		const start = position;
		try {
			for (let i = 0; i < slides.length; i++) {
				index = i;
				status = `Preparing slide ${i + 1} of ${slides.length}…`;
				await tick();
				await exportCurrent();
			}
			status = `Downloaded all ${slides.length} slides. If your browser asked, allow multiple downloads.`;
		} catch (error) {
			status = `Stopped: ${error instanceof Error ? error.message : 'unknown error'}.`;
		} finally {
			index = start;
			busy = false;
		}
	}
</script>

<svelte:window bind:innerHeight />

<section class="deck" aria-labelledby="deck-heading">
	<div class="heading-row">
		<h2 id="deck-heading">Your slides</h2>
		<fieldset class="sizes" disabled={busy}>
			<legend class="visually-hidden">Slide size</legend>
			{#each Object.entries(SLIDE_SIZES) as [key, option] (key)}
				<label>
					<input
						type="radio"
						name="slide-size"
						value={key}
						bind:group={size}
						onchange={() => (status = '')}
					/>
					{option.label}
				</label>
			{/each}
		</fieldset>
	</div>

	{#if current}
		<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
		<div class="stage" role="group" aria-roledescription="carousel" aria-label="Wrap slides" onkeydown={onKeydown}>
			<p class="counter" aria-live="polite">
				Slide {position + 1} of {slides.length}: {current.title}
			</p>

			<SlideFrame
				width={dimensions.width}
				height={dimensions.height}
				maxPreviewHeight={Math.max(320, innerHeight * 0.7)}
				description={describeSlide(current)}
				bind:root
			>
				{#if current.kind === 'top'}
					<TopListSlide slide={current} {size} covers={coversFor(current.items, $slideOptions.covers[current.id])} />
				{:else if current.kind === 'lengths'}
					<LengthsSlide slide={current} {size} />
				{:else}
					<MonthSlide slide={current} {size} />
				{/if}
			</SlideFrame>

			<div class="controls">
				<button type="button" class="secondary" onclick={() => go(position - 1)} disabled={busy}>
					<span aria-hidden="true">←</span> Previous
				</button>
				<button type="button" class="secondary" onclick={() => go(position + 1)} disabled={busy}>
					Next <span aria-hidden="true">→</span>
				</button>
				<span class="spacer"></span>
				<button type="button" class="primary" onclick={downloadOne} disabled={busy}>Download this slide</button>
				<button type="button" class="secondary" onclick={downloadAll} disabled={busy}>Download all</button>
			</div>
			{#if current.kind === 'top'}
				<CoverControls slide={current} choice={$slideOptions.covers[current.id]} disabled={busy} />
			{/if}
			<p class="hint">Tip: use the left and right arrow keys to move between slides.</p>
			<p class="status" role="status">{status}</p>
		</div>
	{:else}
		<p>No slides for {stats.year} yet.</p>
	{/if}

	{#if deck.skipped.length > 0}
		<details class="skipped">
			<summary>{deck.skipped.length} {deck.skipped.length === 1 ? 'slide' : 'slides'} not shown</summary>
			<ul>
				{#each deck.skipped as skipped (skipped.id)}
					<li><strong>{skipped.title}</strong>: {skipped.reason}</li>
				{/each}
			</ul>
		</details>
	{/if}
</section>

<style>
	.deck {
		display: grid;
		gap: 1rem;
	}

	.heading-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem 1.5rem;
	}

	h2 {
		margin: 0;
		font-family: var(--font-display);
		font-size: 1.375rem;
		color: var(--color-primary-800);
	}

	.sizes {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1rem;
		margin: 0;
		padding: 0;
		border: none;
	}

	.sizes label {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		cursor: pointer;
	}

	.sizes input {
		accent-color: var(--color-primary-700);
	}

	.stage {
		display: grid;
		gap: 0.75rem;
	}

	.counter,
	.hint,
	.status {
		margin: 0;
	}

	.counter {
		font-weight: 600;
	}

	.hint {
		font-size: 0.875rem;
		color: var(--color-ink-soft);
	}

	.status:empty {
		display: none;
	}

	.controls {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}

	.spacer {
		flex: 1;
	}

	button {
		font: inherit;
		font-weight: 600;
		padding: 0.5rem 1rem;
		border-radius: 0.5rem;
		cursor: pointer;
	}

	button:disabled {
		cursor: progress;
		opacity: 0.6;
	}

	.primary {
		border: 2px solid var(--color-primary-700);
		background: var(--color-primary-700);
		color: var(--color-surface);
	}

	.secondary {
		border: 2px solid var(--color-primary-700);
		background: var(--color-surface);
		color: var(--color-primary-700);
	}

	button:focus-visible,
	input:focus-visible,
	summary:focus-visible {
		outline: 3px solid var(--color-focus);
		outline-offset: 2px;
	}

	.skipped summary {
		cursor: pointer;
		color: var(--color-ink-soft);
	}

	.skipped ul {
		margin: 0.5rem 0 0;
		padding-left: 1.25rem;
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
