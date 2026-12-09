<script lang="ts">
	import type { WrapStats } from '#lib/schemas/index.ts';
	import type { ExportFormat } from '#lib/utils/export/imageExporter.ts';

	interface Props {
		stats: WrapStats;
		format: ExportFormat;
		/** Custom title */
		title?: string;
	}

	let { stats, format, title }: Props = $props();

	const monthName = (month: number) =>
		new Date(2000, month - 1, 1).toLocaleString('en', { month: 'long' });

	const displayTitle = $derived(title ?? `${stats.year} Year in Review`);
	const hoursListened = $derived(Math.round(stats.totalRuntimeMinutes / 60));
	const topAuthor = $derived(stats.topAuthors[0]);
	const topNarrator = $derived(stats.topNarrators[0]);
	const topGenre = $derived(stats.topGenres[0]);
	const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

	// Determine layout based on aspect ratio
	const isVertical = $derived(format.height > format.width);
	const isSquare = $derived(format.width === format.height);
</script>

<div
	class="share-card"
	class:vertical={isVertical}
	class:square={isSquare}
	class:horizontal={!isVertical && !isSquare}
	style="width: {format.width}px; height: {format.height}px;"
	data-export-root
>
	<div class="card-background">
		<div class="gradient-overlay"></div>
	</div>

	<div class="card-content">
		<!-- Header -->
		<header class="card-header">
			<div class="logo">
				<span class="logo-icon" aria-hidden="true">🎧</span>
				<span class="logo-text">Audy</span>
			</div>
			<h1 class="card-title">{displayTitle}</h1>
		</header>

		<!-- Main Stats -->
		<section class="main-stats">
			<div class="stat-hero">
				<span class="stat-value">{stats.bookCount}</span>
				<span class="stat-label">Books Borrowed</span>
			</div>

			<div class="stat-row">
				{#if stats.loanCount > stats.bookCount}
					<div class="stat-item">
						<span class="stat-number">{stats.loanCount}</span>
						<span class="stat-name">Loans</span>
					</div>
				{/if}
				{#if hoursListened > 0}
					<div class="stat-item">
						<span class="stat-number">{hoursListened.toLocaleString()}</span>
						<span class="stat-name">Hours of Audio</span>
					</div>
				{/if}
			</div>
		</section>

		<!-- Highlights -->
		<section class="highlights">
			{#if topAuthor}
				<div class="highlight">
					<span class="highlight-label">Top Author</span>
					<span class="highlight-value">{topAuthor.name}</span>
					<span class="highlight-detail">{plural(topAuthor.bookCount, 'book')}</span>
				</div>
			{/if}

			{#if stats.busiestMonth}
				<div class="highlight">
					<span class="highlight-label">Busiest Month</span>
					<span class="highlight-value">{monthName(stats.busiestMonth.month)}</span>
					<span class="highlight-detail">{plural(stats.busiestMonth.bookCount, 'book')}</span>
				</div>
			{/if}

			{#if topNarrator}
				<div class="highlight">
					<span class="highlight-label">Top Narrator</span>
					<span class="highlight-value">{topNarrator.name}</span>
					<span class="highlight-detail">{plural(topNarrator.bookCount, 'book')}</span>
				</div>
			{/if}

			{#if topGenre}
				<div class="highlight">
					<span class="highlight-label">Top Genre</span>
					<span class="highlight-value">{topGenre.name}</span>
					<span class="highlight-detail">{plural(topGenre.bookCount, 'book')}</span>
				</div>
			{/if}
		</section>

		<!-- Footer -->
		<footer class="card-footer">
			<span class="footer-text">Made with Audy</span>
			<span class="footer-year">{stats.year}</span>
		</footer>
	</div>
</div>

<style>
	.share-card {
		position: relative;
		overflow: hidden;
		font-family: var(--font-body, system-ui, sans-serif);
	}

	.card-background {
		position: absolute;
		inset: 0;
		background: linear-gradient(135deg, #667eea 0%, #764ba2 50%, #f093fb 100%);
	}

	.gradient-overlay {
		position: absolute;
		inset: 0;
		background:
			radial-gradient(circle at 20% 20%, rgba(255, 255, 255, 0.1) 0%, transparent 50%),
			radial-gradient(circle at 80% 80%, rgba(255, 255, 255, 0.08) 0%, transparent 40%);
	}

	.card-content {
		position: relative;
		z-index: 1;
		height: 100%;
		display: flex;
		flex-direction: column;
		padding: 5%;
		color: white;
	}

	/* Header */
	.card-header {
		text-align: center;
		margin-bottom: auto;
	}

	.logo {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5em;
		margin-bottom: 1em;
		opacity: 0.9;
	}

	.logo-icon {
		font-size: 1.5em;
	}

	.logo-text {
		font-weight: 600;
		font-size: 0.9em;
		letter-spacing: 0.05em;
		text-transform: uppercase;
	}

	.card-title {
		font-family: var(--font-display, Georgia, serif);
		font-size: 2.5em;
		font-weight: 700;
		margin: 0;
		text-shadow: 0 2px 10px rgba(0, 0, 0, 0.2);
	}

	/* Main Stats */
	.main-stats {
		text-align: center;
		margin: auto 0;
	}

	.stat-hero {
		margin-bottom: 1.5em;
	}

	.stat-value {
		display: block;
		font-family: var(--font-display, Georgia, serif);
		font-size: 6em;
		font-weight: 700;
		line-height: 1;
		text-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
	}

	.stat-label {
		display: block;
		font-size: 1.2em;
		text-transform: uppercase;
		letter-spacing: 0.1em;
		opacity: 0.9;
		margin-top: 0.25em;
	}

	.stat-row {
		display: flex;
		justify-content: center;
		gap: 3em;
	}

	.stat-item {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.25em;
	}

	.stat-number {
		font-size: 2em;
		font-weight: 700;
	}

	.stat-name {
		font-size: 0.9em;
		opacity: 0.8;
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	/* Highlights */
	.highlights {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 1.5em;
		margin: 2em 0;
	}

	.highlight {
		background: rgba(255, 255, 255, 0.15);
		backdrop-filter: blur(10px);
		padding: 1em 1.5em;
		border-radius: 1em;
		text-align: center;
		min-width: 120px;
	}

	.highlight-label {
		display: block;
		font-size: 0.75em;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		opacity: 0.8;
		margin-bottom: 0.25em;
	}

	.highlight-value {
		display: block;
		font-size: 1.25em;
		font-weight: 600;
	}

	.highlight-detail {
		display: block;
		font-size: 0.8em;
		opacity: 0.7;
	}

	.card-footer {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-top: auto;
		padding-top: 1em;
		opacity: 0.7;
		font-size: 0.8em;
	}

	/* Vertical (Instagram Story) layout adjustments */
	.vertical .card-title {
		font-size: 2em;
	}

	.vertical .stat-value {
		font-size: 5em;
	}

	.vertical .highlights {
		flex-direction: column;
		align-items: center;
	}

	.vertical .highlight {
		width: 80%;
	}

	/* Square layout adjustments */
	.square .card-title {
		font-size: 2em;
	}

	.square .stat-value {
		font-size: 4.5em;
	}

	.square .stat-row {
		gap: 2em;
	}

	/* Horizontal layout adjustments */
	.horizontal .card-content {
		flex-direction: row;
		flex-wrap: wrap;
		align-items: center;
	}

	.horizontal .card-header {
		width: 100%;
		margin-bottom: 1em;
	}

	.horizontal .main-stats {
		flex: 1;
		margin: 0;
	}

	.horizontal .highlights {
		flex: 1;
		flex-direction: column;
		align-items: flex-start;
		margin: 0;
	}

	.horizontal .card-footer {
		width: 100%;
	}
</style>
