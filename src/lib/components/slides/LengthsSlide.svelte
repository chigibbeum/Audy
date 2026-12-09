<script lang="ts">
	import type { WrapBook } from '#lib/schemas/index.ts';
	import { formatRuntime } from '#lib/utils/format.ts';
	import type { LengthsSlide, SlideSize } from '#lib/utils/slides/slideDeck.ts';
	import CoverTile from './CoverTile.svelte';
	import SlideLayout from './SlideLayout.svelte';

	interface Props {
		slide: LengthsSlide;
		size: SlideSize;
	}

	let { slide, size }: Props = $props();

	const entries = $derived(
		[
			{ label: 'Longest', book: slide.longest },
			...(slide.shortest ? [{ label: 'Shortest', book: slide.shortest }] : [])
		] satisfies { label: string; book: WrapBook }[]
	);
	const coverSize = $derived(size === 'story' ? 360 : 300);
</script>

<SlideLayout title={slide.title} year={slide.year} {size}>
	<div class="entries {size}">
		{#each entries as entry (entry.label)}
			<section class="entry">
				<CoverTile book={entry.book} size={coverSize} />
				<div class="details">
					<p class="label">{entry.label}</p>
					<p class="runtime">{formatRuntime(entry.book.runtimeMinutes ?? 0)}</p>
					<p class="title">{entry.book.title}</p>
					<p class="author">{entry.book.author}</p>
				</div>
			</section>
		{/each}
	</div>
</SlideLayout>

<style>
	.entries {
		display: flex;
		flex-direction: column;
		gap: 120px;
	}

	.entries.square {
		flex-direction: row;
		gap: 56px;
	}

	.entry {
		display: flex;
		align-items: center;
		gap: 56px;
	}

	.square .entry {
		flex: 1;
		min-width: 0;
		flex-direction: column;
		align-items: flex-start;
		gap: 28px;
	}

	.details {
		min-width: 0;
	}

	p {
		margin: 0;
	}

	.label {
		font-size: 34px;
		font-weight: 600;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--slide-accent);
	}

	.runtime {
		margin: 8px 0 20px;
		font-family: var(--font-display);
		font-size: 76px;
		font-weight: 700;
		line-height: 1;
		white-space: nowrap;
	}

	.square .runtime {
		font-size: 56px;
		margin-bottom: 12px;
	}

	.title {
		font-size: 48px;
		font-weight: 600;
		line-height: 1.2;
		overflow: hidden;
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		/* The PNG exporter ignores line clamping; this caps it at the same lines */
		max-height: 3.6em;
	}

	.square .title {
		font-size: 32px;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		max-height: 2.4em;
	}

	.author {
		margin-top: 8px;
		font-size: 36px;
		color: var(--slide-muted);
	}

	.square .author {
		font-size: 26px;
	}
</style>
