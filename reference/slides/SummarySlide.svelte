<script lang="ts">
	import { fly, fade } from 'svelte/transition';
	import type { ReadingStats } from '$lib/schemas';

	interface Props {
		stats: ReadingStats;
		onShare?: () => void;
		onDownload?: () => void;
	}

	let { stats, onShare, onDownload }: Props = $props();

	const year = stats.year;
	const topAuthor = stats.content.topAuthors[0];
	const busiestMonth = stats.temporal.busiestMonth;
</script>

<div class="slide summary-slide" transition:fly={{ y: 50, duration: 500 }}>
	<div class="content">
		<h1 class="title" transition:fade={{ delay: 200, duration: 600 }}>
			That's Your {year}!
		</h1>

		<div class="highlights" transition:fade={{ delay: 400, duration: 600 }}>
			<div class="highlight-card">
				<div class="highlight-icon">📚</div>
				<div class="highlight-value">{stats.summary.totalBooks}</div>
				<div class="highlight-label">Books Borrowed</div>
			</div>

			{#if topAuthor}
				<div class="highlight-card">
					<div class="highlight-icon">✨</div>
					<div class="highlight-value">{topAuthor.name}</div>
					<div class="highlight-label">Top Author</div>
				</div>
			{/if}

			{#if busiestMonth}
				<div class="highlight-card">
					<div class="highlight-icon">📅</div>
					<div class="highlight-value">{busiestMonth}</div>
					<div class="highlight-label">Busiest Month</div>
				</div>
			{/if}

			{#if stats.reading.totalPagesRead}
				<div class="highlight-card">
					<div class="highlight-icon">📖</div>
					<div class="highlight-value">{stats.reading.totalPagesRead.toLocaleString()}</div>
					<div class="highlight-label">Pages Read</div>
				</div>
			{/if}

			{#if stats.reading.totalHoursListened}
				<div class="highlight-card">
					<div class="highlight-icon">🎧</div>
					<div class="highlight-value">{Math.round(stats.reading.totalHoursListened)}</div>
					<div class="highlight-label">Hours Listened</div>
				</div>
			{/if}

			{#if stats.achievements.length > 0}
				<div class="highlight-card">
					<div class="highlight-icon">🏆</div>
					<div class="highlight-value">{stats.achievements.length}</div>
					<div class="highlight-label">Achievements</div>
				</div>
			{/if}
		</div>

		<div class="actions" transition:fade={{ delay: 600, duration: 600 }}>
			{#if onShare}
				<button class="action-btn primary" onclick={onShare}>
					<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
						<circle cx="18" cy="5" r="3"/>
						<circle cx="6" cy="12" r="3"/>
						<circle cx="18" cy="19" r="3"/>
						<line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/>
						<line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>
					</svg>
					Share Your Wrapped
				</button>
			{/if}

			{#if onDownload}
				<button class="action-btn secondary" onclick={onDownload}>
					<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
						<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
						<polyline points="7 10 12 15 17 10"/>
						<line x1="12" y1="15" x2="12" y2="3"/>
					</svg>
					Download Images
				</button>
			{/if}
		</div>

		<p class="footer-text" transition:fade={{ delay: 800, duration: 600 }}>
			Thank you for reading with Libby in {year}!
		</p>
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
		max-width: 800px;
		width: 100%;
	}

	.title {
		font-family: var(--font-display);
		font-size: 3rem;
		font-weight: 700;
		color: var(--color-warm-900);
		margin-bottom: 3rem;
	}

	.highlights {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
		gap: 1.5rem;
		margin-bottom: 3rem;
	}

	.highlight-card {
		background: white;
		padding: 1.5rem;
		border-radius: 1rem;
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
	}

	.highlight-icon {
		font-size: 2rem;
		margin-bottom: 0.75rem;
	}

	.highlight-value {
		font-family: var(--font-display);
		font-size: 1.5rem;
		font-weight: 700;
		color: var(--color-primary-600);
		margin-bottom: 0.25rem;
		word-wrap: break-word;
	}

	.highlight-label {
		font-size: 0.875rem;
		color: var(--color-warm-600);
		text-transform: uppercase;
		letter-spacing: 0.05em;
		font-weight: 600;
	}

	.actions {
		display: flex;
		gap: 1rem;
		justify-content: center;
		flex-wrap: wrap;
		margin-bottom: 2rem;
	}

	.action-btn {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.875rem 1.75rem;
		border-radius: 9999px;
		border: none;
		font-weight: 600;
		cursor: pointer;
		transition: all 0.2s;
	}

	.action-btn.primary {
		background: var(--color-primary-500);
		color: white;
		box-shadow: 0 4px 14px rgba(245, 158, 11, 0.3);
	}

	.action-btn.primary:hover {
		background: var(--color-primary-600);
		transform: translateY(-2px);
		box-shadow: 0 6px 20px rgba(245, 158, 11, 0.4);
	}

	.action-btn.secondary {
		background: white;
		color: var(--color-warm-700);
		border: 2px solid var(--color-warm-300);
	}

	.action-btn.secondary:hover {
		background: var(--color-warm-50);
		border-color: var(--color-warm-400);
	}

	.footer-text {
		font-size: 1rem;
		color: var(--color-warm-500);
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

		.subtitle {
			font-size: 1rem;
			margin-bottom: 1.5rem;
		}

		.highlights {
			grid-template-columns: repeat(2, 1fr);
			gap: 0.75rem;
			margin-bottom: 1.5rem;
		}

		.highlight-card {
			padding: 0.75rem;
			gap: 0.5rem;
		}

		.highlight-icon {
			font-size: 1.25rem;
		}

		.highlight-value {
			font-size: 1rem;
		}

		.highlight-label {
			font-size: 0.75rem;
		}

		.action-buttons {
			gap: 0.75rem;
		}

		.action-btn {
			padding: 0.75rem 1.25rem;
			font-size: 0.875rem;
		}
	}

	@media (min-width: 768px) and (max-width: 1023px) {
		.title {
			font-size: 2.5rem;
		}

		.highlights {
			grid-template-columns: repeat(3, 1fr);
		}

		.highlight-card {
			padding: 1.5rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.action-btn {
			transition: none;
		}
	}
</style>
