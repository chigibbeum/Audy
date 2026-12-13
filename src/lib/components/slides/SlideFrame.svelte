<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		/** Slide size in pixels: what the PNG will be */
		width: number;
		height: number;
		/** Tallest the preview may be on screen, in CSS pixels */
		maxPreviewHeight: number;
		/** Everything the slide shows, read by screen readers instead of the slide's parts */
		description: string;
		/** Inline CSS variables for the slide's colors (see `themeStyle`) */
		themeStyle?: string;
		/** False for previews: the exporter finds the slide to draw by `data-export-root` */
		exportable?: boolean;
		/** The fixed-size element, for exporting */
		root?: HTMLElement;
		children: Snippet;
	}

	let { width, height, maxPreviewHeight, description, themeStyle = '', exportable = true, root = $bindable(), children }: Props = $props();

	let available = $state(0);
	const scale = $derived(
		available > 0 ? Math.min(1, available / width, maxPreviewHeight / height) : 0
	);
</script>

<!--
	The slide is laid out at its real pixel size and scaled down to fit. The
	exporter clears the transform on [data-export-root], so the PNG is full size.
-->
<div class="viewport" bind:clientWidth={available} style:height="{height * scale}px">
	<div
		class="slide"
		data-export-root={exportable ? '' : undefined}
		bind:this={root}
		role={exportable ? 'img' : 'group'}
		aria-label={description}
		style={themeStyle}
		style:width="{width}px"
		style:height="{height}px"
		style:transform="scale({scale})"
		style:--preview-scale={scale || 1}
		style:visibility={scale > 0 ? 'visible' : 'hidden'}
	>
		{@render children()}
	</div>
</div>

<style>
	.viewport {
		position: relative;
		width: 100%;
		overflow: hidden;
		display: flex;
		justify-content: center;
	}

	.slide {
		position: relative;
		flex: none;
		transform-origin: top center;
		background: var(--slide-bg);
		color: var(--slide-fg);
		overflow: hidden;
	}
</style>
