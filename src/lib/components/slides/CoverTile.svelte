<script lang="ts" module>
	const LIGHT = '#fffdf7';
	const DARK = '#22142d';
</script>

<script lang="ts">
	import type { WrapBook } from '#lib/schemas/index.ts';
	import { contrastRatio } from '#lib/utils/slides/themes.ts';

	interface Props {
		book: WrapBook;
		/** Edge length in slide pixels */
		size: number;
	}

	let { book, size }: Props = $props();

	let failed = $state(false);
	/** Letters on the book's own cover color, whatever the theme: light or dark, whichever reads better */
	const initialsColor = $derived(
		book.coverColor === null
			? 'var(--slide-fg)'
			: contrastRatio(book.coverColor, LIGHT) >= contrastRatio(book.coverColor, DARK)
				? LIGHT
				: DARK
	);
	const initials = $derived(
		book.title
			.split(/\s+/)
			.filter((word) => /^[\p{L}\p{N}]/u.test(word))
			.slice(0, 2)
			.map((word) => word[0].toUpperCase())
			.join('')
	);
</script>

<!--
	Libby's cover color fills the tile while the image loads, or if it can't.
	The image is decorative: the slide's description names every book.
	crossorigin lets the exporter paint it into the PNG (both cover hosts allow it).
-->
<div
	class="cover"
	style:width="{size}px"
	style:height="{size}px"
	style:background-color={book.coverColor ?? 'var(--slide-cover)'}
>
	{#if book.coverUrl && !failed}
		<img src={book.coverUrl} alt="" crossorigin="anonymous" onerror={() => (failed = true)} />
	{:else}
		<span class="initials" style:color={initialsColor} style:font-size="{Math.round(size * 0.3)}px" aria-hidden="true">{initials}</span>
	{/if}
</div>

<style>
	.cover {
		position: relative;
		flex: none;
		overflow: hidden;
		border-radius: 12px;
		box-shadow: 0 12px 32px var(--slide-shadow);
		display: grid;
		place-items: center;
	}

	img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}

	.initials {
		font-family: var(--font-display);
		font-weight: 700;
		opacity: 0.85;
	}
</style>
