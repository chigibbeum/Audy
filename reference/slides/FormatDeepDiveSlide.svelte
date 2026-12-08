<script lang="ts">
	import { fly, fade } from 'svelte/transition';
	import type { ReadingStats } from '$lib/schemas';

	interface Props {
		stats: ReadingStats;
	}

	let { stats }: Props = $props();

	const { totalPagesRead, totalHoursListened } = stats.reading;
	const { totalEbooks, totalAudiobooks, favoriteFormat } = stats.summary;

	// Calculate some interesting derived stats
	const pagesPerDay = totalPagesRead && stats.temporal.monthlyBreakdown.length > 0
		? Math.round(totalPagesRead / (stats.temporal.monthlyBreakdown.length * 30))
		: 0;

	const hoursPerWeek = totalHoursListened
		? Math.round((totalHoursListened / (stats.temporal.monthlyBreakdown.length || 1)) / 4)
		: 0;

	const formatPreference = favoriteFormat === 'ebook' ? 'reading'
		: favoriteFormat === 'audiobook' ? 'listening'
		: 'both';
</script>

<div class="slide format-slide" transition:fly={{ y: 50, duration: 500 }}>
	<div class="content">
		<h1 class="title" transition:fade={{ delay: 200, duration: 600 }}>
			{#if formatPreference === 'reading'}
				You're a Reader 📖
			{:else if formatPreference === 'listening'}
				You're a Listener 🎧
			{:else}
				You Love Both! 📚
			{/if}
		</h1>

		<!-- Format Stats -->
		<div class="format-stats" transition:fade={{ delay: 400, duration: 600 }}>
			<!-- Ebooks Section -->
			{#if totalEbooks > 0}
				<div class="format-section ebook-section">
					<div class="format-header">
						<div class="format-icon">📖</div>
						<h2 class="format-title">Ebooks</h2>
					</div>

					<div class="format-metrics">
						<div class="metric-card">
							<div class="metric-value">{totalEbooks}</div>
							<div class="metric-label">Ebooks Read</div>
						</div>

						{#if totalPagesRead}
							<div class="metric-card highlight">
								<div class="metric-value">{totalPagesRead.toLocaleString()}</div>
								<div class="metric-label">Total Pages</div>
							</div>
						{/if}

						{#if pagesPerDay > 0}
							<div class="metric-card">
								<div class="metric-value">~{pagesPerDay}</div>
								<div class="metric-label">Pages per Day</div>
							</div>
						{/if}
					</div>

					{#if stats.content.longestBook?.format === 'ebook' && stats.content.longestBook?.pages}
						<p class="format-fact">
							Longest: <strong>{stats.content.longestBook.title}</strong>
							({stats.content.longestBook.pages} pages)
						</p>
					{/if}
				</div>
			{/if}

			<!-- Audiobooks Section -->
			{#if totalAudiobooks > 0}
				<div class="format-section audiobook-section">
					<div class="format-header">
						<div class="format-icon">🎧</div>
						<h2 class="format-title">Audiobooks</h2>
					</div>

					<div class="format-metrics">
						<div class="metric-card">
							<div class="metric-value">{totalAudiobooks}</div>
							<div class="metric-label">Audiobooks</div>
						</div>

						{#if totalHoursListened}
							<div class="metric-card highlight">
								<div class="metric-value">{Math.round(totalHoursListened)}</div>
								<div class="metric-label">Hours Listened</div>
							</div>
						{/if}

						{#if hoursPerWeek > 0}
							<div class="metric-card">
								<div class="metric-value">~{hoursPerWeek}</div>
								<div class="metric-label">Hours per Week</div>
							</div>
						{/if}
					</div>

					{#if stats.content.longestBook?.format === 'audiobook' && stats.content.longestBook?.durationMinutes}
						<p class="format-fact">
							Longest: <strong>{stats.content.longestBook.title}</strong>
							({Math.round(stats.content.longestBook.durationMinutes / 60)} hours)
						</p>
					{/if}
				</div>
			{/if}
		</div>

		<!-- Fun Comparison -->
		{#if totalHoursListened && totalHoursListened > 24}
			<div class="fun-fact" transition:fade={{ delay: 600, duration: 600 }}>
				<p>
					That's <strong>{Math.floor(totalHoursListened / 24)}</strong> full days of listening! 🎉
				</p>
			</div>
		{:else if totalPagesRead && totalPagesRead > 10000}
			<div class="fun-fact" transition:fade={{ delay: 600, duration: 600 }}>
				<p>
					Over <strong>{Math.floor(totalPagesRead / 1000)}0,000</strong> pages! That's incredible! 🎉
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
		background: linear-gradient(135deg, var(--color-accent-50) 0%, var(--color-primary-50) 100%);
	}

	.content {
		text-align: center;
		max-width: 800px;
		width: 100%;
	}

	.title {
		font-family: var(--font-display);
		font-size: 2.5rem;
		font-weight: 700;
		color: var(--color-warm-900);
		margin-bottom: 3rem;
	}

	.format-stats {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
		gap: 2rem;
		margin-bottom: 2rem;
	}

	.format-section {
		background: white;
		padding: 2rem;
		border-radius: 1.5rem;
		box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
		text-align: center;
	}

	.ebook-section {
		border-top: 4px solid var(--color-ebook);
	}

	.audiobook-section {
		border-top: 4px solid var(--color-audiobook);
	}

	.format-header {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.75rem;
		margin-bottom: 1.5rem;
	}

	.format-icon {
		font-size: 3rem;
	}

	.format-title {
		font-family: var(--font-display);
		font-size: 1.5rem;
		font-weight: 700;
		color: var(--color-warm-900);
	}

	.format-metrics {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(100px, 1fr));
		gap: 1rem;
		margin-bottom: 1.5rem;
	}

	.metric-card {
		padding: 1rem;
		background: var(--color-warm-50);
		border-radius: 0.75rem;
	}

	.metric-card.highlight {
		background: linear-gradient(135deg, var(--color-primary-100), var(--color-secondary-100));
	}

	.metric-value {
		font-family: var(--font-display);
		font-size: 1.75rem;
		font-weight: 700;
		color: var(--color-primary-600);
		margin-bottom: 0.25rem;
	}

	.metric-label {
		font-size: 0.75rem;
		color: var(--color-warm-600);
		text-transform: uppercase;
		letter-spacing: 0.05em;
		font-weight: 600;
	}

	.format-fact {
		font-size: 0.9375rem;
		color: var(--color-warm-700);
		padding: 0.75rem;
		background: var(--color-warm-100);
		border-radius: 0.5rem;
		border-left: 3px solid var(--color-primary-400);
	}

	.fun-fact {
		display: inline-block;
		padding: 1rem 2rem;
		background: white;
		border: 2px solid var(--color-primary-300);
		border-radius: 9999px;
		font-size: 1.125rem;
		color: var(--color-warm-800);
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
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

		.format-stats {
			grid-template-columns: 1fr;
			gap: 1rem;
		}

		.format-section {
			padding: 1rem;
		}

		.format-icon {
			font-size: 2rem;
			margin-bottom: 0.5rem;
		}

		.format-title {
			font-size: 1rem;
			margin-bottom: 0.75rem;
		}

		.metric-value {
			font-size: 1.25rem;
		}

		.metric-label {
			font-size: 0.75rem;
		}

		.fun-fact {
			padding: 0.75rem 1rem;
			font-size: 0.875rem;
			margin-top: 1rem;
		}
	}

	@media (min-width: 768px) and (max-width: 1023px) {
		.title {
			font-size: 2.25rem;
		}

		.format-stats {
			grid-template-columns: repeat(2, 1fr);
		}

		.format-section {
			padding: 2rem;
		}
	}
</style>
