<script lang="ts">
	import { fly, fade } from 'svelte/transition';
	import type { ReadingStats } from '$lib/schemas';

	interface Props {
		stats: ReadingStats;
	}

	let { stats }: Props = $props();

	const { busiestMonth, longestStreak, averagePerMonth } = stats.temporal;
	const weekdayData = stats.temporal.weekdayPattern || [];
	const maxWeekdayCount = Math.max(...weekdayData.map(d => d.count), 1);
</script>

<div class="slide reading-patterns-slide" transition:fly={{ y: 50, duration: 500 }}>
	<div class="content">
		<h1 class="title" transition:fade={{ delay: 200, duration: 600 }}>
			Your Reading Patterns
		</h1>

		<!-- Key Stats Grid -->
		<div class="stats-grid" transition:fade={{ delay: 400, duration: 600 }}>
			{#if busiestMonth}
				<div class="stat-card">
					<div class="stat-icon">📅</div>
					<div class="stat-value">{busiestMonth}</div>
					<div class="stat-label">Busiest Month</div>
				</div>
			{/if}

			{#if longestStreak > 0}
				<div class="stat-card highlight">
					<div class="stat-icon">🔥</div>
					<div class="stat-value">{longestStreak}</div>
					<div class="stat-label">Day Streak</div>
				</div>
			{/if}

			<div class="stat-card">
				<div class="stat-icon">📊</div>
				<div class="stat-value">{averagePerMonth.toFixed(1)}</div>
				<div class="stat-label">Books per Month</div>
			</div>
		</div>

		<!-- Weekday Pattern -->
		{#if weekdayData.length > 0}
			<div class="weekday-section" transition:fade={{ delay: 600, duration: 600 }}>
				<h2 class="section-title">Your Reading Days</h2>
				<div class="weekday-chart">
					{#each weekdayData as day}
						<div class="day-column">
							<div class="day-bar-container">
								<div
									class="day-bar"
									style="height: {(day.count / maxWeekdayCount) * 100}%"
								>
									<span class="bar-value">{day.count}</span>
								</div>
							</div>
							<div class="day-label">{day.day.slice(0, 3)}</div>
						</div>
					{/each}
				</div>
				<p class="weekday-note">
					{#if weekdayData[0]?.count === maxWeekdayCount}
						You love starting the week with a new book!
					{:else if weekdayData[weekdayData.length - 1]?.count === maxWeekdayCount}
						Weekend reader detected! 📚
					{:else}
						You borrow books throughout the week
					{/if}
				</p>
			</div>
		{/if}
	</div>
</div>

<style>
	.slide {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: calc(var(--vh, 1vh) * 100);
		padding: 2rem;
		background: linear-gradient(135deg, var(--color-secondary-50) 0%, var(--color-warm-50) 100%);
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

	.stats-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
		gap: 1.5rem;
		margin-bottom: 3rem;
	}

	.stat-card {
		background: white;
		padding: 1.5rem;
		border-radius: 1rem;
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
	}

	.stat-card.highlight {
		background: linear-gradient(135deg, var(--color-primary-50), var(--color-secondary-50));
		border: 2px solid var(--color-primary-200);
	}

	.stat-icon {
		font-size: 2rem;
		margin-bottom: 0.75rem;
	}

	.stat-value {
		font-family: var(--font-display);
		font-size: 2rem;
		font-weight: 700;
		color: var(--color-primary-600);
		margin-bottom: 0.5rem;
	}

	.stat-label {
		font-size: 0.875rem;
		color: var(--color-warm-600);
		text-transform: uppercase;
		letter-spacing: 0.05em;
		font-weight: 600;
	}

	.weekday-section {
		background: white;
		padding: 2rem;
		border-radius: 1rem;
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
	}

	.section-title {
		font-family: var(--font-display);
		font-size: 1.5rem;
		font-weight: 600;
		color: var(--color-warm-800);
		margin-bottom: 1.5rem;
	}

	.weekday-chart {
		display: flex;
		justify-content: space-around;
		align-items: flex-end;
		height: 180px;
		margin-bottom: 1.5rem;
		padding: 0 1rem;
	}

	.day-column {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.5rem;
		flex: 1;
		max-width: 80px;
	}

	.day-bar-container {
		width: 100%;
		height: 150px;
		display: flex;
		align-items: flex-end;
		justify-content: center;
	}

	.day-bar {
		width: 100%;
		max-width: 48px;
		background: linear-gradient(180deg, var(--color-primary-400), var(--color-primary-600));
		border-radius: 0.5rem 0.5rem 0 0;
		position: relative;
		transition: height 0.6s ease-out;
		min-height: 8px;
		display: flex;
		align-items: flex-start;
		justify-content: center;
		padding-top: 0.5rem;
	}

	.bar-value {
		font-size: 0.75rem;
		font-weight: 700;
		color: white;
	}

	.day-label {
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--color-warm-700);
	}

	.weekday-note {
		font-size: 0.9375rem;
		color: var(--color-warm-600);
		font-style: italic;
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

		.stats-grid {
			grid-template-columns: repeat(2, 1fr);
			gap: 0.75rem;
		}

		.stat-card {
			padding: 0.75rem;
			gap: 0.5rem;
		}

		.stat-icon {
			font-size: 1.25rem;
		}

		.stat-value {
			font-size: 1.25rem;
		}

		.stat-label {
			font-size: 0.75rem;
		}

		.weekday-section {
			padding: 1rem;
			margin-top: 1rem;
		}

		.weekday-chart {
			height: 120px;
			padding: 0 0.5rem;
		}

		.day-bar-container {
			height: 100px;
		}

		.day-label {
			font-size: 0.65rem;
		}
	}

	@media (min-width: 768px) and (max-width: 1023px) {
		.title {
			font-size: 2.25rem;
		}

		.stats-grid {
			grid-template-columns: repeat(3, 1fr);
		}

		.weekday-chart {
			height: 180px;
		}

		.day-bar-container {
			height: 160px;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.day-bar {
			transition: none;
		}
	}
</style>
