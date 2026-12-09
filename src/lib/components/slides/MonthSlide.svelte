<script lang="ts">
	import { monthName, plural } from '#lib/utils/format.ts';
	import type { MonthSlide, SlideSize } from '#lib/utils/slides/slideDeck.ts';
	import SlideLayout from './SlideLayout.svelte';

	interface Props {
		slide: MonthSlide;
		size: SlideSize;
	}

	let { slide, size }: Props = $props();

	const max = $derived(Math.max(1, ...slide.months.map((month) => month.bookCount)));
	const chartHeight = $derived(size === 'story' ? 680 : 300);
	const caption = $derived(
		slide.id === 'busiest'
			? `You borrowed the most in ${monthName(slide.highlight.month)}.`
			: `Your lightest month of borrowing.`
	);
</script>

<SlideLayout title={slide.title} year={slide.year} {size}>
	<div class="content {size}">
		<div class="headline">
			<p class="month">{monthName(slide.highlight.month)}</p>
			<p class="count">{plural(slide.highlight.bookCount, 'book')}</p>
			<p class="caption">{caption}</p>
		</div>

		<div class="chart" style:height="{chartHeight}px">
			{#each slide.months as month (month.month)}
				{@const highlighted = month.month === slide.highlight.month}
				{@const inProgress = month.month === slide.inProgressMonth}
				<div class="column">
					<span class="value" class:highlighted>{month.bookCount}</span>
					<div
						class="bar"
						class:highlighted
						class:in-progress={inProgress}
						style:height="{(month.bookCount / max) * (chartHeight - 110)}px"
					></div>
					<span class="initial" class:highlighted>{monthName(month.month)[0]}</span>
				</div>
			{/each}
		</div>
		{#if slide.inProgressMonth}
			<p class="note">{monthName(slide.inProgressMonth)} so far</p>
		{/if}
	</div>
</SlideLayout>

<style>
	.content {
		display: flex;
		flex-direction: column;
		gap: 112px;
	}

	.content.square {
		gap: 36px;
	}

	p {
		margin: 0;
	}

	.month {
		font-family: var(--font-display);
		/* Sized so "September", the longest name, fits the slide's width */
		font-size: 140px;
		font-weight: 700;
		line-height: 1;
		color: var(--slide-accent);
	}

	.square .month {
		font-size: 96px;
	}

	.count {
		margin-top: 16px;
		font-size: 64px;
		font-weight: 600;
	}

	.square .count {
		font-size: 40px;
	}

	.caption {
		margin-top: 16px;
		font-size: 40px;
		color: var(--slide-muted);
	}

	.square .caption {
		font-size: 28px;
	}

	.chart {
		display: grid;
		grid-template-columns: repeat(12, 1fr);
		align-items: end;
		gap: 14px;
	}

	.column {
		height: 100%;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		align-items: center;
		gap: 12px;
	}

	.bar {
		width: 100%;
		min-height: 6px;
		border-radius: 10px 10px 4px 4px;
		background: var(--slide-bar);
	}

	.bar.highlighted {
		background: var(--slide-accent);
	}

	/* A month still in progress: outlined, since its count isn't final */
	.bar.in-progress {
		background: transparent;
		border: 4px dashed var(--slide-bar);
	}

	.value,
	.initial {
		font-size: 30px;
		font-weight: 600;
		color: var(--slide-muted);
		font-variant-numeric: tabular-nums;
	}

	.square .value,
	.square .initial {
		font-size: 24px;
	}

	.value.highlighted,
	.initial.highlighted {
		color: var(--slide-accent);
		font-size: 40px;
	}

	.square .value.highlighted,
	.square .initial.highlighted {
		font-size: 30px;
	}

	.note {
		text-align: right;
		font-size: 28px;
		color: var(--slide-muted);
	}
</style>
