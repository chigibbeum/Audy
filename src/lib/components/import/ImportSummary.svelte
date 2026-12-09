<script lang="ts">
	import type { DataSource } from '#lib/schemas/index.ts';
	import { plural } from '#lib/utils/format.ts';

	interface Props {
		fileName: string | null;
		dataSource: DataSource | null;
		/** Distinct books across the whole export */
		totalBooks: number;
		years: number[];
		year: number | null;
		warnings: string[];
		onYearChange: (year: number) => void;
		onStartOver: () => void;
	}

	let { fileName, dataSource, totalBooks, years, year, warnings, onYearChange, onStartOver }: Props =
		$props();

	const yearRange = $derived(
		years.length > 1 ? `${years.at(-1)}–${years[0]}` : String(years[0] ?? '')
	);
</script>

<section class="import-summary" aria-labelledby="import-summary-heading">
	<div class="heading-row">
		<h2 id="import-summary-heading">Your export</h2>
		<button type="button" class="link-button" onclick={onStartOver}>Use a different file</button>
	</div>

	<p class="facts">
		<span class="file-name">{fileName}</span>:
		{plural(totalBooks, 'book')} borrowed {years.length > 1 ? `from ${yearRange}` : `in ${yearRange}`}.
	</p>

	{#if dataSource === 'csv'}
		<p class="notice">
			CSV exports don't say which loans were audiobooks, so book lengths, narrators and genres
			can't be looked up. Export your timeline as <strong>JSON</strong> to get every slide.
		</p>
	{/if}

	{#if years.length > 1}
		<label class="year-picker">
			<span>Year to wrap</span>
			<select
				value={year}
				onchange={(event) => onYearChange(Number(event.currentTarget.value))}
			>
				{#each years as option (option)}
					<option value={option}>{option}</option>
				{/each}
			</select>
		</label>
	{/if}

	{#if warnings.length > 0}
		<details class="warnings">
			<summary>{plural(warnings.length, 'note')} from reading the file</summary>
			<ul>
				{#each warnings as warning, index (index)}
					<li>{warning}</li>
				{/each}
			</ul>
		</details>
	{/if}
</section>

<style>
	.import-summary {
		display: grid;
		gap: 0.75rem;
	}

	.heading-row {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.5rem 1rem;
	}

	h2 {
		margin: 0;
		font-family: var(--font-display);
		font-size: 1.375rem;
		color: var(--color-primary-800);
	}

	.facts {
		margin: 0;
	}

	.file-name {
		font-weight: 600;
		overflow-wrap: anywhere;
	}

	.notice {
		margin: 0;
		padding: 0.75rem 1rem;
		border-radius: 0.5rem;
		background: var(--color-warning-100);
		color: var(--color-ink);
	}

	.year-picker {
		display: inline-flex;
		align-items: center;
		gap: 0.75rem;
		font-weight: 600;
	}

	select {
		font: inherit;
		font-weight: 400;
		padding: 0.375rem 0.75rem;
		border: 1px solid var(--color-control-border);
		border-radius: 0.375rem;
		background: var(--color-surface);
		color: var(--color-ink);
	}

	.link-button {
		font: inherit;
		padding: 0.25rem 0;
		border: none;
		background: none;
		color: var(--color-primary-700);
		text-decoration: underline;
		cursor: pointer;
	}

	select:focus-visible,
	.link-button:focus-visible,
	summary:focus-visible {
		outline: 3px solid var(--color-focus);
		outline-offset: 2px;
	}

	.warnings {
		color: var(--color-ink-soft);
	}

	.warnings summary {
		cursor: pointer;
	}

	.warnings ul {
		margin: 0.5rem 0 0;
		padding-left: 1.25rem;
		font-size: 0.9375rem;
	}
</style>
