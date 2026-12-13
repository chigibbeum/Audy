<script lang="ts">
	import type { WrapBook } from '#lib/schemas/index.ts';
	import { plural } from '#lib/utils/format.ts';
	import type { SlideSize, TopSlide } from '#lib/utils/slides/slideDeck.ts';
	import CoverTile from './CoverTile.svelte';
	import SlideLayout from './SlideLayout.svelte';

	interface Props {
		slide: TopSlide;
		size: SlideSize;
		/** One cover per ranked name, as the user chose them (see `coversFor`) */
		covers: WrapBook[];
	}

	let { slide, size, covers }: Props = $props();
	const coverSize = $derived(size === 'story' ? 184 : 120);
</script>

<SlideLayout title={slide.title} year={slide.year} {size}>
	<div class="content {size}">
		<div class="covers">
			{#each covers as book, index (index)}
				<div class="cover-slot" style:--tilt="{(index % 2 === 0 ? -1 : 1) * 3}deg">
					<CoverTile {book} size={coverSize} />
				</div>
			{/each}
		</div>

		<ol>
			{#each slide.items as item, index (item.name)}
				<li class:first={index === 0}>
					<span class="rank">{index + 1}</span>
					<span class="name">{item.name}</span>
					<span class="count">{plural(item.bookCount, 'book')}</span>
				</li>
			{/each}
		</ol>
	</div>
</SlideLayout>

<style>
	.content {
		display: flex;
		flex-direction: column;
		gap: 120px;
	}

	.content.square {
		gap: 48px;
	}

	.covers {
		display: flex;
		justify-content: center;
		gap: 20px;
	}

	.cover-slot {
		transform: rotate(var(--tilt));
	}

	ol {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 48px;
	}

	.square ol {
		gap: 20px;
	}

	li {
		display: grid;
		grid-template-columns: 84px 1fr auto;
		align-items: baseline;
		gap: 28px;
		font-size: 58px;
		line-height: 1.15;
	}

	.square li {
		grid-template-columns: 56px 1fr auto;
		font-size: 38px;
	}

	.rank {
		font-family: var(--font-display);
		font-weight: 700;
		color: var(--slide-accent);
	}

	.name {
		font-weight: 600;
		overflow: hidden;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		/* The PNG exporter ignores line clamping; this caps it at the same two lines */
		max-height: 2.3em;
	}

	.count {
		font-size: 0.7em;
		color: var(--slide-muted);
		white-space: nowrap;
	}

	li.first {
		font-size: 80px;
	}

	.square li.first {
		font-size: 48px;
	}
</style>
