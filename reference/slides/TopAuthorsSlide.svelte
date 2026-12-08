<script lang="ts">
	import { fly, fade } from 'svelte/transition';
	import type { ReadingStats } from '$lib/schemas';

	interface Props {
		stats: ReadingStats;
	}

	let { stats }: Props = $props();

	const topAuthors = stats.content.topAuthors.slice(0, 5);
	const maxCount = topAuthors[0]?.bookCount || 1;
</script>

<div class="slide top-authors-slide" transition:fly={{ y: 50, duration: 500 }}>
	<div class="content">
		<h1 class="title" transition:fade={{ delay: 200, duration: 600 }}>
			Your Top Authors
		</h1>

		{#if topAuthors.length > 0}
			<div class="authors-list" transition:fade={{ delay: 400, duration: 600 }}>
				{#each topAuthors as author, i}
					<div
						class="author-card"
						style="animation-delay: {(i + 1) * 100}ms"
					>
						<div class="author-rank">
							<span class="rank-number">{i + 1}</span>
						</div>

						<div class="author-info">
							<h2 class="author-name">{author.name}</h2>
							<p class="author-books">
								{author.bookCount} {author.bookCount === 1 ? 'book' : 'books'}
							</p>

							<!-- Book titles -->
							{#if author.titles.length > 0}
								<div class="book-titles">
									{#each author.titles.slice(0, 3) as title}
										<span class="book-tag">{title}</span>
									{/each}
									{#if author.titles.length > 3}
										<span class="book-tag more">+{author.titles.length - 3} more</span>
									{/if}
								</div>
							{/if}
						</div>

						<!-- Progress bar showing relative popularity -->
						<div class="author-bar">
							<div
								class="bar-fill"
								style="width: {(author.bookCount / maxCount) * 100}%"
							></div>
						</div>
					</div>
				{/each}
			</div>

			<p class="footer-note" transition:fade={{ delay: 800, duration: 600 }}>
				You explored <strong>{stats.content.topAuthors.length}</strong> authors this year
			</p>
		{:else}
			<p class="no-data">No author data available</p>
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
		background: linear-gradient(135deg, var(--color-primary-50) 0%, var(--color-warm-50) 100%);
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

	.authors-list {
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
		margin-bottom: 2rem;
	}

	.author-card {
		position: relative;
		background: white;
		padding: 1.5rem;
		border-radius: 1rem;
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
		text-align: left;
		animation: slideIn 0.5s ease-out backwards;
		overflow: hidden;
	}

	@keyframes slideIn {
		from {
			opacity: 0;
			transform: translateX(-20px);
		}
		to {
			opacity: 1;
			transform: translateX(0);
		}
	}

	.author-rank {
		position: absolute;
		top: 1rem;
		right: 1rem;
		width: 40px;
		height: 40px;
		display: flex;
		align-items: center;
		justify-content: center;
		background: linear-gradient(135deg, var(--color-primary-400), var(--color-primary-600));
		border-radius: 50%;
		box-shadow: 0 2px 8px rgba(245, 158, 11, 0.3);
	}

	.rank-number {
		font-family: var(--font-display);
		font-size: 1.25rem;
		font-weight: 700;
		color: white;
	}

	.author-info {
		padding-right: 3rem;
	}

	.author-name {
		font-family: var(--font-display);
		font-size: 1.5rem;
		font-weight: 700;
		color: var(--color-warm-900);
		margin-bottom: 0.25rem;
	}

	.author-books {
		font-size: 0.9375rem;
		color: var(--color-warm-600);
		margin-bottom: 1rem;
	}

	.book-titles {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-bottom: 1rem;
	}

	.book-tag {
		display: inline-block;
		padding: 0.25rem 0.75rem;
		background: var(--color-warm-100);
		color: var(--color-warm-700);
		font-size: 0.8125rem;
		border-radius: 9999px;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		max-width: 200px;
	}

	.book-tag.more {
		background: var(--color-primary-100);
		color: var(--color-primary-700);
		font-weight: 600;
	}

	.author-bar {
		height: 4px;
		background: var(--color-warm-200);
		border-radius: 9999px;
		overflow: hidden;
		margin-top: 0.75rem;
	}

	.bar-fill {
		height: 100%;
		background: linear-gradient(90deg, var(--color-primary-400), var(--color-primary-600));
		border-radius: 9999px;
		transition: width 0.6s ease-out;
	}

	.footer-note {
		font-size: 1rem;
		color: var(--color-warm-600);
	}

	.no-data {
		color: var(--color-warm-500);
		font-size: 1.125rem;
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

		.author-list {
			gap: 0.75rem;
		}

		.author-card {
			padding: 0.75rem;
			gap: 0.5rem;
		}

		.author-name {
			font-size: 1rem;
		}

		.author-rank {
			width: 32px;
			height: 32px;
			min-width: 32px;
		}

		.rank-number {
			font-size: 1rem;
		}

		.book-tag {
			max-width: 120px;
			padding: 0.25rem 0.5rem;
			font-size: 0.75rem;
		}
	}

	@media (min-width: 768px) and (max-width: 1023px) {
		.title {
			font-size: 2.25rem;
		}

		.author-card {
			grid-template-columns: repeat(2, 1fr);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.author-card {
			animation: none;
		}

		.bar-fill {
			transition: none;
		}
	}
</style>
