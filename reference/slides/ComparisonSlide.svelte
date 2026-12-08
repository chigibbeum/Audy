<script lang="ts">
	import { fly, fade } from 'svelte/transition';
	import type { PeriodComparison } from '$lib/utils/periodFilter';

	interface Props {
		comparison: PeriodComparison;
	}

	let { comparison }: Props = $props();

	// Calculate format breakdown for each period
	function getFormatBreakdown(books: Array<{ format?: string }>) {
		let ebooks = 0;
		let audiobooks = 0;
		let magazines = 0;

		for (const book of books) {
			if (book.format === 'ebook') ebooks++;
			else if (book.format === 'audiobook') audiobooks++;
			else if (book.format === 'magazine') magazines++;
		}

		return { ebooks, audiobooks, magazines };
	}

	const currentFormats = $derived(getFormatBreakdown(comparison.current.books));
	const previousFormats = $derived(getFormatBreakdown(comparison.previous.books));

	// Get trend icon
	function getTrendIcon(trend: 'up' | 'down' | 'same'): string {
		if (trend === 'up') return '↑';
		if (trend === 'down') return '↓';
		return '→';
	}

	// Get trend color class
	function getTrendClass(trend: 'up' | 'down' | 'same'): string {
		if (trend === 'up') return 'trend-up';
		if (trend === 'down') return 'trend-down';
		return 'trend-same';
	}

	// Get insight message based on comparison
	function getInsightMessage(): string {
		const { trend, percentageChange, difference } = comparison;
		const absDiff = Math.abs(difference);
		const absPercent = Math.abs(percentageChange);

		if (trend === 'up') {
			if (absPercent >= 50) {
				return `You really picked up the pace! ${absDiff} more books borrowed.`;
			}
			return `A solid increase in your reading journey.`;
		}
		if (trend === 'down') {
			if (absPercent >= 50) {
				return `Life got busy—you borrowed ${absDiff} fewer books this period.`;
			}
			return `A slight dip, but quality matters more than quantity!`;
		}
		return `You kept a consistent reading rhythm between periods.`;
	}

	// Calculate bar widths for visual comparison
	const maxCount = $derived(Math.max(comparison.current.bookCount, comparison.previous.bookCount, 1));
	const currentWidth = $derived((comparison.current.bookCount / maxCount) * 100);
	const previousWidth = $derived((comparison.previous.bookCount / maxCount) * 100);
</script>

<div class="slide comparison-slide" transition:fly={{ y: 50, duration: 500 }}>
	<div class="content">
		<h1 class="title" transition:fade={{ delay: 200, duration: 600 }}>
			Period Comparison
		</h1>

		<p class="subtitle" transition:fade={{ delay: 300, duration: 600 }}>
			{comparison.current.period.label} vs {comparison.previous.period.label}
		</p>

		<!-- Main comparison visual -->
		<div class="comparison-cards" transition:fade={{ delay: 400, duration: 600 }}>
			<!-- Current Period -->
			<div class="period-card current">
				<div class="period-header">
					<span class="period-label">Current</span>
					<span class="period-name">{comparison.current.period.label}</span>
				</div>
				<div class="period-count">{comparison.current.bookCount}</div>
				<div class="period-unit">books</div>
				<div class="format-breakdown">
					{#if currentFormats.ebooks > 0}
						<span class="format-item ebook">{currentFormats.ebooks} ebooks</span>
					{/if}
					{#if currentFormats.audiobooks > 0}
						<span class="format-item audiobook">{currentFormats.audiobooks} audiobooks</span>
					{/if}
					{#if currentFormats.magazines > 0}
						<span class="format-item magazine">{currentFormats.magazines} magazines</span>
					{/if}
				</div>
			</div>

			<!-- Trend indicator -->
			<div class="trend-indicator {getTrendClass(comparison.trend)}">
				<span class="trend-icon">{getTrendIcon(comparison.trend)}</span>
				<span class="trend-value">
					{#if comparison.trend === 'same'}
						No change
					{:else}
						{comparison.trend === 'up' ? '+' : ''}{comparison.difference}
					{/if}
				</span>
				{#if comparison.percentageChange !== 0}
					<span class="trend-percent">
						({comparison.percentageChange > 0 ? '+' : ''}{comparison.percentageChange}%)
					</span>
				{/if}
			</div>

			<!-- Previous Period -->
			<div class="period-card previous">
				<div class="period-header">
					<span class="period-label">Previous</span>
					<span class="period-name">{comparison.previous.period.label}</span>
				</div>
				<div class="period-count">{comparison.previous.bookCount}</div>
				<div class="period-unit">books</div>
				<div class="format-breakdown">
					{#if previousFormats.ebooks > 0}
						<span class="format-item ebook">{previousFormats.ebooks} ebooks</span>
					{/if}
					{#if previousFormats.audiobooks > 0}
						<span class="format-item audiobook">{previousFormats.audiobooks} audiobooks</span>
					{/if}
					{#if previousFormats.magazines > 0}
						<span class="format-item magazine">{previousFormats.magazines} magazines</span>
					{/if}
				</div>
			</div>
		</div>

		<!-- Bar comparison -->
		<div class="bar-comparison" transition:fade={{ delay: 500, duration: 600 }}>
			<div class="bar-row">
				<span class="bar-label">Current</span>
				<div class="bar-container">
					<div
						class="bar current-bar"
						style="width: {currentWidth}%"
						role="presentation"
					></div>
				</div>
				<span class="bar-value">{comparison.current.bookCount}</span>
			</div>
			<div class="bar-row">
				<span class="bar-label">Previous</span>
				<div class="bar-container">
					<div
						class="bar previous-bar"
						style="width: {previousWidth}%"
						role="presentation"
					></div>
				</div>
				<span class="bar-value">{comparison.previous.bookCount}</span>
			</div>
		</div>

		<!-- Insight -->
		<div class="insight-card" transition:fade={{ delay: 600, duration: 600 }}>
			<p class="insight-text">{getInsightMessage()}</p>
		</div>
	</div>
</div>

<style>
	.slide {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: calc(var(--vh, 1vh) * 100);
		padding: 2rem;
		background: linear-gradient(135deg, var(--color-primary-50) 0%, var(--color-secondary-50) 100%);
	}

	.content {
		text-align: center;
		max-width: 700px;
		width: 100%;
	}

	.title {
		font-family: var(--font-display);
		font-size: 2.5rem;
		font-weight: 700;
		color: var(--color-warm-900);
		margin-bottom: 0.5rem;
	}

	.subtitle {
		font-size: 1.125rem;
		color: var(--color-warm-600);
		margin-bottom: 2rem;
	}

	.comparison-cards {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 1.5rem;
		margin-bottom: 2rem;
	}

	.period-card {
		background: white;
		border-radius: 1rem;
		padding: 1.5rem;
		min-width: 160px;
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
	}

	.period-card.current {
		border: 2px solid var(--color-primary-300);
	}

	.period-card.previous {
		border: 2px solid var(--color-secondary-300);
	}

	.period-header {
		display: flex;
		flex-direction: column;
		gap: 0.125rem;
		margin-bottom: 0.75rem;
	}

	.period-label {
		font-size: 0.6875rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: var(--color-warm-500);
	}

	.period-name {
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--color-warm-700);
	}

	.period-count {
		font-family: var(--font-display);
		font-size: 3rem;
		font-weight: 700;
		line-height: 1;
	}

	.period-card.current .period-count {
		color: var(--color-primary-600);
	}

	.period-card.previous .period-count {
		color: var(--color-secondary-600);
	}

	.period-unit {
		font-size: 0.875rem;
		color: var(--color-warm-500);
		margin-bottom: 0.75rem;
	}

	.format-breakdown {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		font-size: 0.75rem;
	}

	.format-item {
		padding: 0.125rem 0.5rem;
		border-radius: 9999px;
		background: var(--color-warm-100);
		color: var(--color-warm-600);
	}

	.format-item.ebook {
		background: var(--color-primary-100);
		color: var(--color-primary-700);
	}

	.format-item.audiobook {
		background: var(--color-secondary-100);
		color: var(--color-secondary-700);
	}

	.trend-indicator {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.25rem;
		padding: 1rem;
	}

	.trend-icon {
		font-size: 2rem;
		font-weight: 700;
	}

	.trend-value {
		font-family: var(--font-display);
		font-size: 1.25rem;
		font-weight: 700;
	}

	.trend-percent {
		font-size: 0.875rem;
		font-weight: 600;
	}

	.trend-up {
		color: var(--color-success-600, #16a34a);
	}

	.trend-down {
		color: var(--color-warning-600, #ea580c);
	}

	.trend-same {
		color: var(--color-warm-500);
	}

	.bar-comparison {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		padding: 1.5rem;
		background: white;
		border-radius: 1rem;
		margin-bottom: 1.5rem;
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
	}

	.bar-row {
		display: flex;
		align-items: center;
		gap: 1rem;
	}

	.bar-label {
		font-size: 0.8125rem;
		font-weight: 600;
		color: var(--color-warm-600);
		width: 60px;
		text-align: right;
	}

	.bar-container {
		flex: 1;
		height: 24px;
		background: var(--color-warm-100);
		border-radius: 12px;
		overflow: hidden;
	}

	.bar {
		height: 100%;
		border-radius: 12px;
		transition: width 0.8s ease-out;
	}

	.current-bar {
		background: linear-gradient(90deg, var(--color-primary-400), var(--color-primary-500));
	}

	.previous-bar {
		background: linear-gradient(90deg, var(--color-secondary-400), var(--color-secondary-500));
	}

	.bar-value {
		font-family: var(--font-display);
		font-size: 1rem;
		font-weight: 700;
		color: var(--color-warm-800);
		width: 40px;
	}

	.insight-card {
		background: white;
		padding: 1.5rem 2rem;
		border-radius: 1rem;
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
	}

	.insight-text {
		font-size: 1rem;
		color: var(--color-warm-700);
		line-height: 1.6;
		margin: 0;
	}

	@media (max-width: 640px) {
		.slide {
			padding: 1rem;
		}

		.content {
			padding: 0 0.5rem;
			padding-bottom: 2rem;
		}

		.title {
			font-size: 1.5rem;
			margin-bottom: 1.5rem;
		}

		.comparison-cards {
			flex-direction: column;
			gap: 0.75rem;
			margin-bottom: 1.5rem;
		}

		.period-card {
			min-width: unset;
			width: 100%;
			padding: 1rem;
		}

		.period-title {
			font-size: 0.875rem;
			margin-bottom: 0.5rem;
		}

		.trend-indicator {
			flex-direction: row;
			gap: 0.5rem;
			padding: 0.5rem;
			margin-bottom: 0.75rem;
		}

		.trend-icon {
			font-size: 1.25rem;
		}

		.period-count {
			font-size: 2rem;
		}

		.chart-container {
			height: 120px;
			margin: 0.75rem 0;
		}

		.bar-label {
			width: 40px;
			font-size: 0.65rem;
		}

		.bar-value {
			font-size: 0.75rem;
			width: 25px;
		}

		.insight-card {
			padding: 1rem 1.25rem;
		}

		.insight-text {
			font-size: 0.875rem;
		}
	}

	@media (min-width: 768px) and (max-width: 1023px) {
		.title {
			font-size: 2.25rem;
		}

		.period-card {
			min-width: 320px;
		}

		.period-count {
			font-size: 2.75rem;
		}

		.bar-label {
			width: 60px;
			font-size: 0.875rem;
		}

		.bar-value {
			font-size: 0.95rem;
			width: 35px;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.bar {
			transition: none;
		}
	}
</style>
