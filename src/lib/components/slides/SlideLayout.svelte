<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { SlideSize } from '#lib/utils/slides/slideDeck.ts';

	interface Props {
		title: string;
		year: number;
		size: SlideSize;
		children: Snippet;
	}

	let { title, year, size, children }: Props = $props();
</script>

<div class="layout {size}">
	<header>
		<p class="eyebrow">Audy · {year}</p>
		<h2>{title}</h2>
	</header>
	<div class="body">
		{@render children()}
	</div>
	<footer>Made with <span class="wordmark">audy</span></footer>
</div>

<style>
	.layout {
		box-sizing: border-box;
		width: 100%;
		height: 100%;
		display: flex;
		flex-direction: column;
		padding: 120px 96px 96px;
		font-family: var(--font-reading);
		background:
			radial-gradient(circle at 85% 0%, var(--slide-glow), transparent 45%),
			var(--slide-bg);
	}

	.layout.square {
		padding: 72px 80px 64px;
	}

	.eyebrow {
		margin: 0 0 24px;
		font-size: 34px;
		font-weight: 600;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--slide-accent);
	}

	h2 {
		margin: 0;
		font-family: var(--font-display);
		font-size: 100px;
		line-height: 1.05;
		color: var(--slide-fg);
	}

	.square h2 {
		font-size: 64px;
	}

	.body {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		justify-content: center;
	}

	footer {
		font-size: 30px;
		color: var(--slide-muted);
	}

	footer .wordmark {
		color: var(--slide-fg);
	}

	.square footer {
		font-size: 24px;
	}
</style>
