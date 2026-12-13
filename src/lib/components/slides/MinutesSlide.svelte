<script lang="ts">
	import {
		hoursCoverage,
		minutesFigure,
		minutesPerBook,
		type MinutesSlide,
		type SlideSize
	} from '#lib/utils/slides/slideDeck.ts';
	import SlideLayout from './SlideLayout.svelte';

	interface Props {
		slide: MinutesSlide;
		size: SlideSize;
	}

	let { slide, size }: Props = $props();

	const figure = $derived(minutesFigure(slide.totalMinutes));
	const comparison = $derived(minutesPerBook(slide));
	const coverage = $derived(hoursCoverage(slide));
	// Six- and seven-character totals ("30,000", "150,000") would run off a story slide at full size
	// "4,495" → ["4", ",", "495"]: commas are drawn smaller than the digits
	const parts = $derived(figure.value.split(/(,)/));
	const length = $derived(figure.value.length >= 7 ? 'longer' : figure.value.length >= 6 ? 'long' : '');
</script>

<SlideLayout title={slide.title} year={slide.year} {size}>
	<div class="minutes {size}">
		<p class="figure {length}">{#each parts as part, i (i)}{#if part === ','}<span class="comma">,</span>{:else}{part}{/if}{/each}</p>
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
	.minutes {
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

	.figure.long {
		font-size: 260px;
	}

	.figure.longer {
		font-size: 225px;
	}

	/* Half-size, so its tail stays clear of the unit below */
	.comma {
		font-size: 0.5em;
		margin: 0 0.04em;
	}

	.square .figure {
		font-size: 220px;
	}

	.unit {
		/* Clear of the comma's tail in "4,495" */
		margin-top: 28px;
		font-size: 64px;
		font-weight: 600;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--slide-accent);
	}

	.square .unit {
		margin-top: 20px;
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
