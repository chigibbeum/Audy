<script lang="ts">
	import { fly, fade } from 'svelte/transition';
	import type { ReadingStats } from '$lib/schemas';
	import { Badge } from '$lib/components/achievements';
	import { getAchievementProgress, ACHIEVEMENT_DEFINITIONS } from '$lib/achievements';

	interface Props {
		stats: ReadingStats;
	}

	let { stats }: Props = $props();

	const achievements = stats.achievements;
	const progress = $derived(getAchievementProgress(achievements));

	// Group achievements by rarity for display
	const legendaryAchievements = $derived(achievements.filter((a) => a.rarity === 'legendary'));
	const rareAchievements = $derived(achievements.filter((a) => a.rarity === 'rare'));
	const uncommonAchievements = $derived(achievements.filter((a) => a.rarity === 'uncommon'));
	const commonAchievements = $derived(achievements.filter((a) => a.rarity === 'common'));

	// Calculate completion percentage
	const completionPercent = $derived(
		Math.round((progress.earned / progress.total) * 100)
	);
</script>

<div class="slide achievements-slide" transition:fly={{ y: 50, duration: 500 }}>
	<div class="content">
		<h1 class="title" transition:fade={{ delay: 200, duration: 600 }}>
			Your Achievements
		</h1>

		<!-- Progress summary -->
		<div class="progress-summary" transition:fade={{ delay: 400, duration: 600 }}>
			<div class="progress-ring">
				<svg viewBox="0 0 100 100" class="progress-svg">
					<!-- Background circle -->
					<circle cx="50" cy="50" r="40" fill="none" stroke="var(--color-warm-200)" stroke-width="8" />
					<!-- Progress circle -->
					<circle
						cx="50"
						cy="50"
						r="40"
						fill="none"
						stroke="var(--color-primary-500)"
						stroke-width="8"
						stroke-linecap="round"
						stroke-dasharray="{(completionPercent / 100) * 251.2} 251.2"
						transform="rotate(-90 50 50)"
						class="progress-circle"
					/>
				</svg>
				<div class="progress-text">
					<span class="progress-value">{progress.earned}</span>
					<span class="progress-label">of {progress.total}</span>
				</div>
			</div>

			<div class="rarity-breakdown">
				{#each [
					{ rarity: 'legendary', label: 'Legendary', color: '#f59e0b', data: progress.byRarity.legendary },
					{ rarity: 'rare', label: 'Rare', color: 'var(--color-primary-500)', data: progress.byRarity.rare },
					{ rarity: 'uncommon', label: 'Uncommon', color: 'var(--color-accent-500)', data: progress.byRarity.uncommon },
					{ rarity: 'common', label: 'Common', color: 'var(--color-warm-500)', data: progress.byRarity.common }
				] as item}
					<div class="rarity-item">
						<span class="rarity-dot" style="background: {item.color}"></span>
						<span class="rarity-label">{item.label}</span>
						<span class="rarity-count">{item.data.earned}/{item.data.total}</span>
					</div>
				{/each}
			</div>
		</div>

		<!-- Achievements list -->
		<div class="achievements-container" transition:fade={{ delay: 600, duration: 600 }}>
			{#if achievements.length === 0}
				<div class="no-achievements">
					<p>No achievements earned yet. Keep reading!</p>
				</div>
			{:else}
				<!-- Show legendary first with special styling -->
				{#if legendaryAchievements.length > 0}
					<div class="achievement-section legendary-section">
						<h2 class="section-title legendary-title">Legendary</h2>
						<div class="badges-grid">
							{#each legendaryAchievements as achievement, i}
								<Badge {achievement} size="lg" delay={700 + i * 100} />
							{/each}
						</div>
					</div>
				{/if}

				<!-- Rare achievements -->
				{#if rareAchievements.length > 0}
					<div class="achievement-section">
						<h2 class="section-title">Rare</h2>
						<div class="badges-grid">
							{#each rareAchievements as achievement, i}
								<Badge {achievement} size="md" delay={800 + i * 75} />
							{/each}
						</div>
					</div>
				{/if}

				<!-- Uncommon achievements -->
				{#if uncommonAchievements.length > 0}
					<div class="achievement-section">
						<h2 class="section-title">Uncommon</h2>
						<div class="badges-grid">
							{#each uncommonAchievements as achievement, i}
								<Badge {achievement} size="md" delay={900 + i * 50} />
							{/each}
						</div>
					</div>
				{/if}

				<!-- Common achievements -->
				{#if commonAchievements.length > 0}
					<div class="achievement-section">
						<h2 class="section-title">Common</h2>
						<div class="badges-grid compact">
							{#each commonAchievements as achievement, i}
								<Badge {achievement} size="sm" showDescription={false} delay={1000 + i * 30} />
							{/each}
						</div>
					</div>
				{/if}
			{/if}
		</div>
	</div>
</div>

<style>
	.slide {
		display: flex;
		align-items: flex-start;
		justify-content: center;
		min-height: calc(var(--vh, 1vh) * 100);
		padding: 2rem;
		background: linear-gradient(135deg, var(--color-primary-50) 0%, var(--color-accent-50) 100%);
		overflow-y: auto;
	}

	.content {
		text-align: center;
		max-width: 900px;
		width: 100%;
		padding-bottom: 4rem;
	}

	.title {
		font-family: var(--font-display);
		font-size: 2.5rem;
		font-weight: 700;
		color: var(--color-warm-900);
		margin-bottom: 2rem;
	}

	/* Progress Summary */
	.progress-summary {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1.5rem;
		margin-bottom: 3rem;
		padding: 1.5rem;
		background: white;
		border-radius: 1.5rem;
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
	}

	.progress-ring {
		position: relative;
		width: 120px;
		height: 120px;
	}

	.progress-svg {
		width: 100%;
		height: 100%;
	}

	.progress-circle {
		transition: stroke-dasharray 1s ease-out;
	}

	.progress-text {
		position: absolute;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		text-align: center;
	}

	.progress-value {
		display: block;
		font-family: var(--font-display);
		font-size: 2rem;
		font-weight: 700;
		color: var(--color-primary-600);
		line-height: 1;
	}

	.progress-label {
		font-size: 0.75rem;
		color: var(--color-warm-500);
	}

	.rarity-breakdown {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 1rem;
	}

	.rarity-item {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.5rem 1rem;
		background: var(--color-warm-50);
		border-radius: 9999px;
	}

	.rarity-dot {
		width: 10px;
		height: 10px;
		border-radius: 50%;
	}

	.rarity-label {
		font-size: 0.875rem;
		color: var(--color-warm-700);
	}

	.rarity-count {
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--color-warm-900);
		font-variant-numeric: tabular-nums;
	}

	/* Achievements Container */
	.achievements-container {
		display: flex;
		flex-direction: column;
		gap: 2rem;
	}

	.no-achievements {
		padding: 3rem;
		background: white;
		border-radius: 1rem;
		color: var(--color-warm-600);
	}

	.achievement-section {
		text-align: left;
	}

	.section-title {
		font-family: var(--font-display);
		font-size: 1.25rem;
		font-weight: 600;
		color: var(--color-warm-700);
		margin-bottom: 1rem;
		padding-left: 0.5rem;
	}

	.legendary-title {
		background: linear-gradient(90deg, #f59e0b, #fbbf24);
		-webkit-background-clip: text;
		-webkit-text-fill-color: transparent;
		background-clip: text;
	}

	.legendary-section {
		padding: 1.5rem;
		background: linear-gradient(135deg, rgba(251, 191, 36, 0.1) 0%, rgba(245, 158, 11, 0.05) 100%);
		border-radius: 1.5rem;
		border: 2px solid rgba(251, 191, 36, 0.3);
	}

	.badges-grid {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.badges-grid.compact {
		flex-direction: row;
		flex-wrap: wrap;
	}

	@media (min-width: 640px) {
		.progress-summary {
			flex-direction: row;
			justify-content: center;
		}

		.rarity-breakdown {
			flex-direction: column;
			align-items: flex-start;
		}

		.badges-grid {
			display: grid;
			grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
		}

		.badges-grid.compact {
			grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		}
	}

	@media (max-width: 640px) {
		.slide {
			padding: 1rem;
			align-items: flex-start;
			padding-top: 1.5rem;
		}

		.content {
			padding-bottom: 2rem;
			width: 100%;
		}

		.title {
			font-size: 1.5rem;
			margin-bottom: 1.5rem;
		}

		.progress-summary {
			gap: 1rem;
		}

		.progress-ring {
			width: 80px;
			height: 80px;
			min-width: 80px;
		}

		.progress-value {
			font-size: 1.25rem;
		}

		.progress-label {
			font-size: 0.75rem;
		}

		.rarity-breakdown {
			gap: 0.75rem;
		}

		.rarity-item {
			font-size: 0.875rem;
			gap: 0.5rem;
		}

		.badges-grid {
			gap: 0.75rem;
		}

		.achievement-badge {
			width: 100%;
			padding: 0.75rem;
		}

		.badge-icon {
			font-size: 1.5rem;
		}

		.badge-name {
			font-size: 0.875rem;
		}
	}

	@media (min-width: 768px) and (max-width: 1023px) {
		.title {
			font-size: 2.25rem;
		}

		.badges-grid {
			grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.progress-circle {
			transition: none;
		}
	}
</style>
