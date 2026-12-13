<script lang="ts">
	import type { WrapBook } from '#lib/schemas/index.ts';
	import { slideColors, slideOptions } from '#lib/stores/slideOptions.store.ts';
	import { loadCoverPalette } from '#lib/utils/slides/coverPalette.ts';
	import { ensureContrast, themeFromBook } from '#lib/utils/slides/customTheme.ts';

	interface Props {
		/** The year's books, to pick one to theme the slides after */
		books: WrapBook[];
	}

	let { books }: Props = $props();

	/** Books with something to take colors from */
	const choosable = $derived(books.filter((book) => book.coverColor || book.coverUrl));
	/** Index into `choosable` as a string, or '' for none */
	let selected = $state('');
	let status = $state('');
	let request = 0;

	// The color pickers start from what the slides show now
	const current = $derived(slideColors($slideOptions));
	const bgValue = $derived($slideOptions.theme === 'custom' && $slideOptions.custom ? $slideOptions.custom.bg : current.bg);
	const accentValue = $derived(
		$slideOptions.theme === 'custom' && $slideOptions.custom ? $slideOptions.custom.accent : current.accent
	);
	const accentAdjusted = $derived(
		$slideOptions.theme === 'custom' && ensureContrast(accentValue, bgValue).toLowerCase() !== accentValue.toLowerCase()
	);

	async function useBook(value: string) {
		selected = value;
		const book = choosable[Number(value)];
		if (value === '' || !book) return;
		const id = ++request;
		status = book.coverUrl ? 'Reading colors from the cover…' : '';
		// The cover's own colors, read here in the browser; Libby's cover color is enough without them
		const palette = book.coverUrl ? await loadCoverPalette(book.coverUrl, book.coverColor ?? undefined) : null;
		if (id !== request) return;
		const theme = themeFromBook(book, palette);
		if (theme) {
			slideOptions.setCustomTheme(theme);
			status = `Themed after “${book.title}”.`;
		} else {
			status = 'Couldn’t read this cover’s colors. Try another book, or pick colors below.';
		}
	}

	function pick(role: 'bg' | 'accent', value: string) {
		request += 1;
		selected = '';
		status = '';
		slideOptions.setCustomTheme({
			bg: role === 'bg' ? value : bgValue,
			accent: role === 'accent' ? value : accentValue,
			bookTitle: null
		});
	}
</script>

<section class="custom" aria-labelledby="custom-theme-heading">
	<h3 id="custom-theme-heading">Make your own</h3>

	{#if choosable.length > 0}
		<label class="book">
			<span>From a book you love</span>
			<select value={selected} onchange={(event) => useBook(event.currentTarget.value)}>
				<option value="">Choose a book…</option>
				{#each choosable as book, index (index)}
					<option value={String(index)}>{book.title} — {book.author}</option>
				{/each}
			</select>
		</label>
	{/if}
	<p class="status" role="status">{status}</p>

	<div class="pickers">
		<label class="color">
			<input type="color" value={bgValue} oninput={(event) => pick('bg', event.currentTarget.value)} />
			<span>Background</span>
		</label>
		<label class="color">
			<input type="color" value={accentValue} oninput={(event) => pick('accent', event.currentTarget.value)} />
			<span>Highlight</span>
		</label>
	</div>
	{#if accentAdjusted}
		<p class="note">The highlight is shown a little lighter or darker so it’s easy to read on this background.</p>
	{/if}
</section>

<style>
	.custom {
		display: grid;
		gap: 0.75rem;
	}

	h3 {
		margin: 0;
		font-size: 1rem;
		font-weight: 600;
	}

	.book {
		display: grid;
		gap: 0.375rem;
		font-size: 0.875rem;
		color: var(--color-ink-soft);
	}

	/* Same pill as the cover dropdowns */
	select {
		appearance: none;
		font: inherit;
		font-size: 1rem;
		max-width: 100%;
		padding: 0.5rem 2.5rem 0.5rem 1rem;
		border: 1.5px solid var(--color-primary-200);
		border-radius: 999px;
		background-color: var(--color-surface);
		background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M4 6l4 4 4-4' fill='none' stroke='%23a32840' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
		background-repeat: no-repeat;
		background-position: right 0.875rem center;
		background-size: 1rem;
		color: var(--color-text);
		cursor: pointer;
		text-overflow: ellipsis;
	}

	select:hover,
	.color:hover {
		border-color: var(--color-primary-400);
		box-shadow: 0 2px 8px rgba(164, 40, 64, 0.12);
	}

	.pickers {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}

	.color {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.375rem 0.875rem 0.375rem 0.375rem;
		border: 1.5px solid var(--color-primary-200);
		border-radius: 999px;
		background: var(--color-surface);
		cursor: pointer;
		transition:
			border-color 0.15s ease,
			box-shadow 0.15s ease;
	}

	/* A round swatch in place of the browser's square well */
	input[type='color'] {
		width: 2rem;
		height: 2rem;
		padding: 0;
		border: none;
		border-radius: 999px;
		background: none;
		cursor: pointer;
	}

	input[type='color']::-webkit-color-swatch-wrapper {
		padding: 0;
	}

	input[type='color']::-webkit-color-swatch {
		border: 2px solid rgba(34, 20, 45, 0.15);
		border-radius: 999px;
	}

	input[type='color']::-moz-color-swatch {
		border: 2px solid rgba(34, 20, 45, 0.15);
		border-radius: 999px;
	}

	.status,
	.note {
		margin: 0;
		font-size: 0.875rem;
		color: var(--color-ink-soft);
	}

	.status:empty {
		display: none;
	}

	select:focus-visible,
	.color:has(input:focus-visible) {
		outline: 3px solid var(--color-focus);
		outline-offset: 2px;
	}
</style>
