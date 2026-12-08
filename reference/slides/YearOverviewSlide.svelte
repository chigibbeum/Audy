<script lang="ts">
	import { fly, fade } from 'svelte/transition';
	import type { ReadingStats } from '$lib/schemas';
	import { PieChart } from '$lib/components/charts';

	interface Props {
		stats: ReadingStats;
	}

	let { stats }: Props = $props();

	const year = stats.year;
	const { totalBooks, totalEbooks, totalAudiobooks, favoriteFormat } = stats.summary;

	// Calculate percentages for format split
	const ebookPercent = totalBooks > 0 ? Math.round((totalEbooks / totalBooks) * 100) : 0;
	const audiobookPercent = totalBooks > 0 ? Math.round((totalAudiobooks / totalBooks) * 100) : 0;

	// Prepare data for PieChart
	const formatData = $derived(() => {
		const data = [];
		if (totalEbooks > 0) {
			data.push({
				label: 'Ebooks',
				value: totalEbooks,
				color: 'var(--color-ebook)'
			});
		}
		if (totalAudiobooks > 0) {
			data.push({
				label: 'Audiobooks',
				value: totalAudiobooks,
				color: 'var(--color-audiobook)'
			});
		}
		return data;
	});

	// Get top 3 months for quick view
	const topMonths = stats.temporal.monthlyBreakdown
		.sort((a, b) => b.count - a.count)
		.slice(0, 3);
</script>

<div class="slide year-overview-slide" transition:fly={{ y: 50, duration: 500 }}>
	<div class="content">
		<h1 class="title" transition:fade={{ delay: 200, duration: 600 }}>
			Your {year} at a Glance
		</h1>

		<!-- Format Split Visualization -->
		<div class="format-split" transition:fade={{ delay: 400, duration: 600 }}>
			<div class="format-chart">
				<PieChart
					data={formatData()}
					width={200}
					height={200}
					innerRadius={60}
					outerRadius={90}
					centerText="Books"
					centerValue={totalBooks}
				/>
			</div>

			<div class="format-legend">
				{#if totalEbooks > 0}
					<div class="legend-item">
						<span class="legend-color ebook"></span>
						<span class="legend-text">
							<strong>{totalEbooks}</strong> Ebooks <span class="percent">({ebookPercent}%)</span>
						</span>
					</div>
				{/if}
				{#if totalAudiobooks > 0}
					<div class="legend-item">
						<span class="legend-color audiobook"></span>
						<span class="legend-text">
							<strong>{totalAudiobooks}</strong> Audiobooks <span class="percent">({audiobookPercent}%)</span>
						</span>
					</div>
				{/if}
			</div>
		</div>

		<!-- Top Reading Months -->
		{#if topMonths.length > 0}
			<div class="top-months" transition:fade={{ delay: 600, duration: 600 }}>
				<h2 class="section-title">Your Busiest Months</h2>
				<div class="months-list">
					{#each topMonths as monthData, i}
						<div class="month-card" style="animation-delay: {(i + 1) * 100}ms">
							<div class="month-rank">{i + 1}</div>
							<div class="month-info">
								<div class="month-name">{monthData.month}</div>
								<div class="month-count">{monthData.count} books</div>
							</div>
						</div>
					{/each}
				</div>
			</div>
		{/if}

		<!-- Format preference badge -->
		<div class="preference-badge" transition:fade={{ delay: 800, duration: 600 }}>
			{#if favoriteFormat === 'ebook'}
				📖 You're a Reader
			{:else if favoriteFormat === 'audiobook'}
				🎧 You're a Listener
			{:else}
				📚 You Love Both!
			{/if}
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
		background: linear-gradient(135deg, var(--color-accent-50) 0%, var(--color-warm-50) 100%);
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
		margin-bottom: 3rem;
	}

	.format-split {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2rem;
		margin-bottom: 3rem;
	}

	.format-chart {
		width: 200px;
		height: 200px;
	}

	.format-legend {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.legend-item {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}

	.legend-color {
		width: 16px;
		height: 16px;
		border-radius: 4px;
	}

	.legend-color.ebook {
		background: var(--color-ebook);
	}

	.legend-color.audiobook {
		background: var(--color-audiobook);
	}

	.legend-text {
		color: var(--color-warm-700);
		font-size: 0.9375rem;
	}

	.percent {
		color: var(--color-warm-500);
		font-size: 0.875rem;
	}

	.top-months {
		margin-bottom: 2rem;
	}

	.section-title {
		font-family: var(--font-display);
		font-size: 1.5rem;
		font-weight: 600;
		color: var(--color-warm-800);
		margin-bottom: 1.5rem;
	}

	.months-list {
		display: flex;
		gap: 1rem;
		justify-content: center;
		flex-wrap: wrap;
	}

	.month-card {
		display: flex;
		align-items: center;
		gap: 1rem;
		background: white;
		padding: 1rem 1.5rem;
		border-radius: 1rem;
		box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
		animation: slideUp 0.4s ease-out backwards;
	}

	@keyframes slideUp {
		from {
			opacity: 0;
			transform: translateY(10px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}

	.month-rank {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 32px;
		height: 32px;
		background: var(--color-primary-100);
		color: var(--color-primary-700);
		font-weight: 700;
		border-radius: 50%;
		font-size: 0.875rem;
	}

	.month-name {
		font-weight: 600;
		color: var(--color-warm-900);
	}

	.month-count {
		font-size: 0.875rem;
		color: var(--color-warm-600);
	}

	.preference-badge {
		display: inline-block;
		padding: 0.75rem 1.5rem;
		background: white;
		border: 2px solid var(--color-primary-200);
		border-radius: 9999px;
		font-size: 1.125rem;
		font-weight: 600;
		color: var(--color-primary-700);
	}

	@media (max-width: 640px) {
		.slide {
			padding: 1rem;
		}

		.content {
			padding: 0 0.5rem;
		}

		.title {
			font-size: 1.5rem;
			margin-bottom: 1.5rem;
		}

		.format-chart {
			width: 120px;
			height: 120px;
			margin: 1rem 0;
		}

		.months-list {
			flex-direction: column;
			gap: 0.75rem;
		}

		.month-card {
			width: 100%;
			padding: 0.75rem 1rem;
		}

		.month-name {
			font-size: 0.875rem;
		}

		.month-value {
			font-size: 1.25rem;
		}
	}

	@media (min-width: 768px) and (max-width: 1023px) {
		.title {
			font-size: 2.25rem;
		}

		.format-chart {
			width: 240px;
			height: 240px;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.month-card {
			animation: none;
		}
	}
</style>
