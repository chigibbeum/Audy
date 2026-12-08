<script lang="ts">
	import { fly, fade } from 'svelte/transition';
	import type { ReadingStats } from '$lib/schemas';

	interface Props {
		stats: ReadingStats;
	}

	let { stats }: Props = $props();

	const year = stats.year;
</script>

<div class="slide welcome-slide" transition:fly={{ y: 50, duration: 500 }}>
	<div class="content">
		<h1 class="title" transition:fade={{ delay: 200, duration: 600 }}>
			Your {year}
			<span class="highlight">Reading Wrapped</span>
		</h1>

		<div class="stats-preview" transition:fade={{ delay: 400, duration: 600 }}>
			<div class="stat-badge">
				<div class="stat-value">{stats.summary.totalBooks}</div>
				<div class="stat-label">Books Borrowed</div>
			</div>

			{#if stats.summary.totalEbooks > 0 || stats.summary.totalAudiobooks > 0}
				<div class="format-pills">
					{#if stats.summary.totalEbooks > 0}
						<span class="pill ebook">{stats.summary.totalEbooks} Ebooks</span>
					{/if}
					{#if stats.summary.totalAudiobooks > 0}
						<span class="pill audiobook">{stats.summary.totalAudiobooks} Audiobooks</span>
					{/if}
				</div>
			{/if}
		</div>

		<p class="subtitle" transition:fade={{ delay: 600, duration: 600 }}>
			Let's celebrate your reading journey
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
		background: linear-gradient(135deg, var(--color-primary-50) 0%, var(--color-warm-50) 100%);
	}

	.content {
		text-align: center;
		max-width: 600px;
	}

	.title {
		font-family: var(--font-display);
		font-size: 3rem;
		font-weight: 700;
		color: var(--color-warm-900);
		margin-bottom: 2rem;
		line-height: 1.2;
	}

	.highlight {
		display: block;
		background: linear-gradient(135deg, var(--color-primary-500), var(--color-secondary-500));
		-webkit-background-clip: text;
		-webkit-text-fill-color: transparent;
		background-clip: text;
		margin-top: 0.5rem;
	}

	.stats-preview {
		margin: 3rem 0;
	}

	.stat-badge {
		display: inline-block;
		padding: 2rem 3rem;
		background: white;
		border-radius: 1.5rem;
		box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
		margin-bottom: 1.5rem;
	}

	.stat-value {
		font-family: var(--font-display);
		font-size: 4rem;
		font-weight: 700;
		color: var(--color-primary-600);
		line-height: 1;
	}

	.stat-label {
		margin-top: 0.5rem;
		font-size: 1rem;
		color: var(--color-warm-600);
		text-transform: uppercase;
		letter-spacing: 0.05em;
		font-weight: 600;
	}

	.format-pills {
		display: flex;
		gap: 0.75rem;
		justify-content: center;
		flex-wrap: wrap;
	}

	.pill {
		padding: 0.5rem 1rem;
		border-radius: 9999px;
		font-size: 0.875rem;
		font-weight: 600;
		color: white;
	}

	.pill.ebook {
		background: var(--color-ebook);
	}

	.pill.audiobook {
		background: var(--color-audiobook);
	}

	.subtitle {
		font-size: 1.25rem;
		color: var(--color-warm-600);
	}

	@media (max-width: 640px) {
		.slide {
			padding: 1rem;
		}

		.content {
			padding: 0 0.5rem;
		}

		.title {
			font-size: 1.75rem;
			margin-bottom: 1.5rem;
		}

		.stat-value {
			font-size: 2.5rem;
		}

		.stat-badge {
			padding: 1.25rem 1.5rem;
			margin-bottom: 1rem;
		}

		.stats-preview {
			margin: 1.5rem 0;
		}

		.format-pills {
			gap: 0.5rem;
		}

		.subtitle {
			font-size: 1rem;
		}
	}

	@media (min-width: 768px) and (max-width: 1023px) {
		.title {
			font-size: 2.5rem;
		}

		.stat-value {
			font-size: 3.5rem;
		}
	}
</style>
