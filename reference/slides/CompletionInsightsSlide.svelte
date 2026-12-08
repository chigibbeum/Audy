<script lang="ts">
	import { fly, fade } from 'svelte/transition';
	import type { ReadingStats } from '$lib/schemas';

	interface Props {
		stats: ReadingStats;
	}

	let { stats }: Props = $props();

	// Calculate completion breakdown from stats
	// Note: This assumes stats has completion data; otherwise we derive from available data
	const totalBooks = stats.summary.totalBooks;
	const completionRate = stats.summary.completionRate || 0;

	// Estimate completion breakdown if not directly available
	const finishedCount = Math.round((completionRate / 100) * totalBooks);
	const remainingCount = totalBooks - finishedCount;

	// Calculate completion stats
	const completionPercentage = Math.round(completionRate);

	// Determine completion message based on rate
	function getCompletionMessage(rate: number): string {
		if (rate >= 90) return "You're a completionist! Nearly every book finished.";
		if (rate >= 70) return "Strong finish! Most books made it to the end.";
		if (rate >= 50) return "A good mix of finished books and exploration.";
		if (rate >= 30) return "You like to browse and explore before committing.";
		return "You're a curious browser - nothing wrong with that!";
	}

	// Get emoji for completion level
	function getCompletionEmoji(rate: number): string {
		if (rate >= 90) return '🏆';
		if (rate >= 70) return '✅';
		if (rate >= 50) return '📖';
		if (rate >= 30) return '🔍';
		return '📚';
	}

	// Calculate ring progress
	const ringCircumference = 2 * Math.PI * 45; // radius = 45
	const ringOffset = ringCircumference - (completionPercentage / 100) * ringCircumference;
</script>

<div class="slide completion-slide" transition:fly={{ y: 50, duration: 500 }}>
	<div class="content">
		<h1 class="title" transition:fade={{ delay: 200, duration: 600 }}>
			Your Completion Story
		</h1>

		<p class="subtitle" transition:fade={{ delay: 300, duration: 600 }}>
			How you finished what you started
		</p>

		<!-- Main Completion Ring -->
		<div class="completion-ring-container" transition:fade={{ delay: 400, duration: 600 }}>
			<svg class="completion-ring" viewBox="0 0 100 100">
				<!-- Background ring -->
				<circle
					cx="50"
					cy="50"
					r="45"
					fill="none"
					stroke="var(--color-warm-200)"
					stroke-width="8"
				/>
				<!-- Progress ring -->
				<circle
					cx="50"
					cy="50"
					r="45"
					fill="none"
					stroke="var(--color-primary-500)"
					stroke-width="8"
					stroke-linecap="round"
					stroke-dasharray={ringCircumference}
					stroke-dashoffset={ringOffset}
					transform="rotate(-90 50 50)"
					class="progress-ring"
				/>
			</svg>
			<div class="ring-content">
				<span class="ring-emoji">{getCompletionEmoji(completionPercentage)}</span>
				<span class="ring-percentage">{completionPercentage}%</span>
				<span class="ring-label">Completed</span>
			</div>
		</div>

		<!-- Completion Message -->
		<p class="completion-message" transition:fade={{ delay: 500, duration: 600 }}>
			{getCompletionMessage(completionPercentage)}
		</p>

		<!-- Stats Breakdown -->
		<div class="stats-row" transition:fade={{ delay: 600, duration: 600 }}>
			<div class="stat-item finished">
				<div class="stat-icon">✓</div>
				<div class="stat-number">{finishedCount}</div>
				<div class="stat-label">Finished</div>
			</div>

			<div class="stat-divider"></div>

			<div class="stat-item remaining">
				<div class="stat-icon">📋</div>
				<div class="stat-number">{remainingCount}</div>
				<div class="stat-label">In Progress / Browsed</div>
			</div>
		</div>

		<!-- Fun Insight -->
		<div class="insight-card" transition:fade={{ delay: 700, duration: 600 }}>
			{#if completionPercentage >= 80}
				<p class="insight-text">
					You finished <strong>{finishedCount} books</strong> this year!
					That's dedication to your reading goals.
				</p>
			{:else if completionPercentage >= 50}
				<p class="insight-text">
					You completed more than half of what you borrowed.
					Quality over quantity!
				</p>
			{:else}
				<p class="insight-text">
					You explored <strong>{totalBooks} books</strong> this year.
					Sometimes finding the right book takes a few tries!
				</p>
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
		background: linear-gradient(135deg, var(--color-secondary-100) 0%, var(--color-warm-50) 100%);
	}

	.content {
		text-align: center;
		max-width: 600px;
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
		margin-bottom: 2.5rem;
	}

	.completion-ring-container {
		position: relative;
		width: 200px;
		height: 200px;
		margin: 0 auto 2rem;
	}

	.completion-ring {
		width: 100%;
		height: 100%;
	}

	.progress-ring {
		transition: stroke-dashoffset 1s ease-out;
	}

	.ring-content {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
	}

	.ring-emoji {
		font-size: 2rem;
		margin-bottom: 0.25rem;
	}

	.ring-percentage {
		font-family: var(--font-display);
		font-size: 2.5rem;
		font-weight: 700;
		color: var(--color-primary-600);
		line-height: 1;
	}

	.ring-label {
		font-size: 0.875rem;
		color: var(--color-warm-500);
		text-transform: uppercase;
		letter-spacing: 0.05em;
		font-weight: 600;
	}

	.completion-message {
		font-size: 1.125rem;
		color: var(--color-warm-700);
		margin-bottom: 2rem;
		font-style: italic;
	}

	.stats-row {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 2rem;
		margin-bottom: 2rem;
	}

	.stat-item {
		text-align: center;
	}

	.stat-icon {
		font-size: 1.5rem;
		margin-bottom: 0.5rem;
	}

	.stat-item.finished .stat-icon {
		color: var(--color-secondary-500);
	}

	.stat-item.remaining .stat-icon {
		color: var(--color-warm-400);
	}

	.stat-number {
		font-family: var(--font-display);
		font-size: 2rem;
		font-weight: 700;
		color: var(--color-warm-900);
	}

	.stat-label {
		font-size: 0.8125rem;
		color: var(--color-warm-500);
		text-transform: uppercase;
		letter-spacing: 0.03em;
		font-weight: 600;
	}

	.stat-divider {
		width: 1px;
		height: 60px;
		background: var(--color-warm-200);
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

	.insight-text strong {
		color: var(--color-primary-600);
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

		.completion-ring-container {
			width: 120px;
			height: 120px;
		}

		.ring-percentage {
			font-size: 1.5rem;
		}

		.stats-row {
			gap: 1rem;
			flex-direction: column;
			align-items: stretch;
		}

		.stat-box {
			flex: 1;
		}

		.stat-label {
			font-size: 0.75rem;
		}

		.stat-number {
			font-size: 1.25rem;
		}

		.insight-card {
			padding: 1rem 1.25rem;
			margin-top: 1rem;
		}

		.insight-text {
			font-size: 0.875rem;
		}
	}

	@media (min-width: 768px) and (max-width: 1023px) {
		.title {
			font-size: 2.25rem;
		}

		.completion-ring-container {
			width: 220px;
			height: 220px;
		}

		.ring-percentage {
			font-size: 2.5rem;
		}

		.stat-number {
			font-size: 1.75rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.progress-ring {
			transition: none;
		}
	}
</style>
