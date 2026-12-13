<script lang="ts">
	import {
		hoursComparison,
		hoursCoverage,
		hoursFigure,
		type HoursSlide,
		type SlideSize
	} from '#lib/utils/slides/slideDeck.ts';
	import SlideLayout from './SlideLayout.svelte';

	interface Props {
		slide: HoursSlide;
		size: SlideSize;
	}

	let { slide, size }: Props = $props();

	const figure = $derived(hoursFigure(slide.totalMinutes));
	const comparison = $derived(hoursComparison(slide.totalMinutes));
	const coverage = $derived(hoursCoverage(slide));
</script>

<SlideLayout title={slide.title} year={slide.year} {size}>
	<div class="hours {size}">
		<p class="figure">{figure.value}</p>
		<p class="unit">{figure.unit}</p>
		{#if comparison}
			<p class="comparison">{comparison}</p>
		{/if}
		{#if coverage}
			<p class="coverage">{coverage}</p>
		{/if}
	</div>
</SlideLayout>

<style>
	.hours {
		height: 100%;
		display: flex;
		flex-direction: column;
		justify-content: center;
	}

	p {
		margin: 0;
	}

	.figure {
		font-family: var(--font-display);
		font-size: 300px;
		font-weight: 700;
		line-height: 0.95;
		letter-spacing: -0.02em;
		color: var(--slide-fg);
		white-space: nowrap;
	}

	.square .figure {
		font-size: 220px;
	}

	.unit {
		margin-top: 8px;
		font-size: 64px;
		font-weight: 600;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--slide-accent);
	}

	.square .unit {
		font-size: 48px;
	}

	.comparison {
		margin-top: 96px;
		font-size: 56px;
		font-weight: 600;
		line-height: 1.25;
		color: var(--slide-fg);
	}

	.square .comparison {
		margin-top: 56px;
		font-size: 42px;
	}

	.coverage {
		margin-top: 32px;
		font-size: 36px;
		color: var(--slide-muted);
	}

	.square .coverage {
		margin-top: 20px;
		font-size: 28px;
	}
</style>
