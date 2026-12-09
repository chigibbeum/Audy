<script lang="ts">
	import ImportSummary from '#lib/components/import/ImportSummary.svelte';
	import MetadataLookup from '#lib/components/import/MetadataLookup.svelte';
	import WrapSummary from '#lib/components/import/WrapSummary.svelte';
	import SlideDeck from '#lib/components/slides/SlideDeck.svelte';
	import FileUpload from '#lib/components/upload/FileUpload.svelte';
	import {
		lookupScope,
		unmatchedBooks,
		wrapStats,
		wrapStore
	} from '#lib/stores/wrap.store.ts';

	const loading = $derived($wrapStore.status === 'loading');
	const ready = $derived($wrapStore.status === 'ready');
</script>

<main class="home">
	<header class="intro">
		<h1>Audy</h1>
		<p>Year-end summaries of your Libby listening.</p>
	</header>

	{#if !ready}
		<section class="card" aria-labelledby="import-heading">
			<h2 id="import-heading">Import your Libby timeline</h2>
			<p>
				Your export is read here in your browser and never uploaded.
				<a href="/how-to">How to export your timeline from Libby</a>.
			</p>

			<FileUpload
				processing={loading}
				onFileSelect={(file) => wrapStore.importFile(file)}
				onError={(message) => wrapStore.fail(message)}
			/>

			{#if $wrapStore.status === 'error'}
				<div class="error" role="alert">
					<p><strong>That file couldn't be used.</strong></p>
					<ul>
						{#each $wrapStore.errors as error, index (index)}
							<li>{error}</li>
						{/each}
					</ul>
					<p>Make sure it's a timeline export from Libby, saved as JSON (best) or CSV.</p>
				</div>
			{/if}
		</section>
	{:else}
		<div class="card">
			<ImportSummary
				fileName={$wrapStore.fileName}
				dataSource={$wrapStore.dataSource}
				totalBooks={$wrapStore.books.length}
				years={$wrapStore.years}
				year={$wrapStore.year}
				warnings={$wrapStore.warnings}
				onYearChange={(year) => wrapStore.setYear(year)}
				onStartOver={() => wrapStore.reset()}
			/>
		</div>

		<div class="card">
			<MetadataLookup
				status={$wrapStore.lookup.status}
				progress={$wrapStore.lookup.progress}
				scope={$lookupScope}
				unmatched={$unmatchedBooks}
				year={$wrapStore.year}
				onStart={() => wrapStore.startLookup()}
				onStop={() => wrapStore.stopLookup()}
				onFillFromAudible={(key, input) => wrapStore.fillFromAudible(key, input)}
				onFillByHand={(key, entry) => {
					const item = $unmatchedBooks.find((candidate) => candidate.key === key);
					return item ? wrapStore.fillByHand(key, item.book, entry) : 'This book is no longer in the list.';
				}}
				onClearManual={(key) => wrapStore.clearManual(key)}
			/>
		</div>

		{#if $wrapStats}
			{#if $wrapStats.bookCount > 0}
				<div class="card">
					<SlideDeck stats={$wrapStats} />
				</div>
				<div class="card">
					<WrapSummary stats={$wrapStats} />
				</div>
			{:else}
				<div class="card">
					<p>No books were borrowed in {$wrapStats.year}. Pick another year.</p>
				</div>
			{/if}
		{/if}
	{/if}
</main>

<style>
	.home {
		max-width: 48rem;
		margin: 0 auto;
		padding: 3rem 1.25rem 4rem;
		display: grid;
		gap: 1.5rem;
	}

	h1 {
		font-family: var(--font-display);
		font-size: 2.5rem;
		color: var(--color-primary-800);
		margin: 0 0 0.5rem;
	}

	.intro p {
		margin: 0;
		font-size: 1.125rem;
		color: var(--color-ink-soft);
	}

	h2 {
		margin: 0;
		font-family: var(--font-display);
		font-size: 1.375rem;
		color: var(--color-primary-800);
	}

	.card {
		display: grid;
		gap: 1rem;
		padding: 1.5rem;
		border: 1px solid var(--color-border);
		border-radius: 0.75rem;
		background: var(--color-surface);
	}

	.card p {
		margin: 0;
	}

	a {
		color: var(--color-primary-700);
	}

	a:focus-visible {
		outline: 3px solid var(--color-focus);
		outline-offset: 2px;
	}

	.error {
		padding: 1rem;
		border-radius: 0.5rem;
		background: var(--color-error-100);
		color: var(--color-error-700);
		display: grid;
		gap: 0.5rem;
	}

	.error ul {
		margin: 0;
		padding-left: 1.25rem;
	}
</style>
