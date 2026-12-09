<script lang="ts">
	import type { RankedName, WrapBook, WrapStats } from '#lib/schemas/index.ts';
	import { formatHours, formatRuntime, monthName, plural } from '#lib/utils/format.ts';

	interface Props {
		stats: WrapStats;
	}

	let { stats }: Props = $props();

	const inProgress = $derived(stats.completeMonthCount < 12);
	const currentMonth = $derived(inProgress ? stats.completeMonthCount + 1 : null);
	const maxMonthCount = $derived(Math.max(1, ...stats.months.map((m) => m.bookCount)));

	const lists = $derived<{ id: string; title: string; items: RankedName[]; empty: string }[]>([
		{
			id: 'authors',
			title: 'Top authors',
			items: stats.topAuthors,
			empty: 'No authors recorded.'
		},
		{
			id: 'genres',
			title: 'Top genres',
			items: stats.topGenres,
			empty: 'Look up book details to see genres.'
		},
		{
			id: 'narrators',
			title: 'Top narrators',
			items: stats.topNarrators,
			empty: 'Look up book details to see narrators.'
		}
	]);
</script>

{#snippet bookLine(book: WrapBook)}
	<span class="book-title">{book.title}</span>
	<span class="muted">by {book.author}</span>
	{#if book.runtimeMinutes !== null}
		<span class="muted">· {formatRuntime(book.runtimeMinutes)}</span>
	{/if}
{/snippet}

<section class="wrap-summary" aria-labelledby="wrap-summary-heading">
	<h2 id="wrap-summary-heading">Your {stats.year}{inProgress ? ' so far' : ''}</h2>

	<p class="totals">
		<strong>{plural(stats.bookCount, 'book')}</strong>
		{#if stats.loanCount > stats.bookCount}
			across {plural(stats.loanCount, 'loan')}
		{/if}
		{#if stats.totalRuntimeMinutes >= 30}
			· about {formatHours(stats.totalRuntimeMinutes)} hours of audio
			{#if stats.coverage.withRuntime < stats.bookCount}
				<span class="muted">(from {plural(stats.coverage.withRuntime, 'book')} with a known length)</span>
			{/if}
		{/if}
	</p>

	<div class="grid">
		{#each lists as list (list.id)}
			<section aria-labelledby="top-{list.id}">
				<h3 id="top-{list.id}">{list.title}</h3>
				{#if list.items.length > 0}
					<ol>
						{#each list.items as item (item.name)}
							<li>{item.name} <span class="muted">({plural(item.bookCount, 'book')})</span></li>
						{/each}
					</ol>
				{:else}
					<p class="muted">{list.empty}</p>
				{/if}
			</section>
		{/each}

		<section aria-labelledby="lengths">
			<h3 id="lengths">Longest and shortest</h3>
			{#if stats.longestBook}
				<dl>
					<dt>Longest</dt>
					<dd>{@render bookLine(stats.longestBook)}</dd>
					{#if stats.shortestBook}
						<dt>Shortest</dt>
						<dd>{@render bookLine(stats.shortestBook)}</dd>
					{/if}
				</dl>
			{:else}
				<p class="muted">Look up book details to see book lengths.</p>
			{/if}
		</section>
	</div>

	<section aria-labelledby="months-heading">
		<h3 id="months-heading">Months</h3>
		<dl class="month-highlights">
			{#if stats.busiestMonth}
				<dt>Busiest</dt>
				<dd>
					{monthName(stats.busiestMonth.month)}
					<span class="muted">({plural(stats.busiestMonth.bookCount, 'book')})</span>
				</dd>
			{/if}
			{#if stats.quietestMonth}
				<dt>Quietest</dt>
				<dd>
					{monthName(stats.quietestMonth.month)}
					<span class="muted">({plural(stats.quietestMonth.bookCount, 'book')})</span>
				</dd>
			{/if}
		</dl>
		{#if currentMonth}
			<p class="muted">
				{monthName(currentMonth)} isn't over yet, so it can't be the quietest month.
			</p>
		{/if}
		{#if stats.emptyMonthCount > 0}
			<p class="muted">
				{plural(stats.emptyMonthCount, 'month')} with no books {stats.emptyMonthCount === 1 ? "isn't" : "aren't"} counted as quietest.
			</p>
		{/if}

		<table>
			<caption class="visually-hidden">Books borrowed per month, {stats.year}</caption>
			<thead>
				<tr>
					<th scope="col">Month</th>
					<th scope="col">Books</th>
					<th scope="col" aria-hidden="true"></th>
				</tr>
			</thead>
			<tbody>
				{#each stats.months as month (month.month)}
					<tr class:future={stats.completeMonthCount < month.month - 1}>
						<th scope="row">
							{monthName(month.month)}{month.month === currentMonth ? ' (so far)' : ''}
						</th>
						<td>{month.bookCount}</td>
						<td class="bar-cell" aria-hidden="true">
							<span class="bar" style="inline-size: {(month.bookCount / maxMonthCount) * 100}%"></span>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</section>
</section>

<style>
	.wrap-summary {
		display: grid;
		gap: 1.25rem;
	}

	h2 {
		margin: 0;
		font-family: var(--font-display);
		font-size: 1.5rem;
		color: var(--color-primary-800);
	}

	h3 {
		margin: 0 0 0.5rem;
		font-size: 1.0625rem;
		color: var(--color-primary-800);
	}

	p {
		margin: 0;
	}

	.totals {
		font-size: 1.125rem;
	}

	.muted {
		color: var(--color-ink-soft);
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
		gap: 1.25rem;
	}

	.grid > section {
		min-width: 0;
	}

	ol {
		margin: 0;
		padding-left: 1.5rem;
		display: grid;
		gap: 0.25rem;
	}

	dl {
		margin: 0;
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: 0.375rem 0.75rem;
	}

	dt {
		font-weight: 600;
	}

	dd {
		margin: 0;
	}

	.book-title {
		font-style: italic;
	}

	.month-highlights {
		margin-bottom: 0.5rem;
	}

	table {
		margin-top: 0.75rem;
		width: 100%;
		max-width: 32rem;
		border-collapse: collapse;
		font-variant-numeric: tabular-nums;
	}

	th,
	td {
		padding: 0.25rem 0.5rem;
		text-align: left;
		border-bottom: 1px solid var(--color-border);
	}

	thead th {
		font-size: 0.875rem;
		color: var(--color-ink-soft);
	}

	tbody th {
		font-weight: 400;
	}

	td:nth-child(2) {
		text-align: right;
		width: 3.5rem;
	}

	.bar-cell {
		width: 50%;
	}

	.bar {
		display: block;
		block-size: 0.625rem;
		border-radius: 999px;
		background: var(--color-primary-700);
	}

	.future {
		color: var(--color-ink-soft);
	}

	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		margin: -1px;
		padding: 0;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
		border: 0;
	}
</style>
