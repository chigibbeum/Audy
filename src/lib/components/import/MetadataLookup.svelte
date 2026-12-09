<script lang="ts">
	import ManualDetails from './ManualDetails.svelte';
	import type { FillOutcome, LookupScope, LookupStatus, UnmatchedBook } from '#lib/stores/wrap.store.ts';
	import type { HandEntry } from '#lib/utils/metadata/manualEntry.ts';
	import type { LookupProgress } from '#lib/utils/metadata/lookupRunner.ts';
	import { plural } from '#lib/utils/format.ts';

	interface Props {
		status: LookupStatus;
		progress: LookupProgress | null;
		/** The selected year's distinct audiobooks, and how many have a result */
		scope: LookupScope;
		unmatched: UnmatchedBook[];
		year: number | null;
		onStart: () => void;
		onStop: () => void;
		onFillFromAudible: (key: string, input: string) => Promise<FillOutcome>;
		onFillByHand: (key: string, entry: HandEntry) => string | null;
		onClearManual: (key: string) => void;
	}

	let {
		status,
		progress,
		scope,
		unmatched,
		year,
		onStart,
		onStop,
		onFillFromAudible,
		onFillByHand,
		onClearManual
	}: Props = $props();

	const filledCount = $derived(unmatched.filter((item) => item.manual).length);

	const running = $derived(status === 'running');
	const percent = $derived(
		progress && progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0
	);
	const candidates = $derived(scope.candidates);
	/** This year's books still without a result: never looked up, stopped before, or failed */
	const remaining = $derived(scope.candidates - scope.resolved);
	const startLabel = $derived(
		scope.resolved === 0 ? 'Look up book details' : `Look up the remaining ${plural(remaining, 'book')}`
	);
	const canStart = $derived(!running && remaining > 0);

	/** Short status line, announced politely to screen readers */
	const message = $derived.by(() => {
		if (!progress) {
			if (running) return 'Starting…';
			return scope.candidates > 0 && remaining === 0 ? `All ${plural(scope.candidates, 'book')} looked up.` : '';
		}
		const counts = `${progress.matched} matched, ${progress.unmatched} not found${progress.failed ? `, ${progress.failed} failed` : ''}`;
		switch (status) {
			case 'running':
				return `Looked up ${progress.done} of ${plural(progress.total, 'book')}: ${counts}.`;
			case 'stopped':
				return `Stopped after ${progress.done} of ${plural(progress.total, 'book')}: ${counts}.`;
			case 'unavailable':
				return 'Audible couldn’t be reached. Your wrap works without it; length, narrator and genre slides stay empty.';
			case 'done':
				return `Done: ${counts}.`;
			default:
				return '';
		}
	});
</script>

<section class="lookup" aria-labelledby="lookup-heading">
	<h2 id="lookup-heading">Book length, narrators and genres</h2>

	{#if candidates === 0}
		<p>
			{year ? `No audiobooks to look up in ${year}.` : 'No audiobooks to look up.'} Slides for length,
			narrators and genres will be empty.
		</p>
	{:else}
		<p>
			Libby exports leave these out. Audy can look up your {year} audiobooks ({plural(candidates, 'book')})
			on Audible's public catalog.
		</p>
		<p class="disclosure">
			<strong>What's sent:</strong> each book's title, author, ISBN and publisher, from your computer
			to Audible. Nothing else from your export leaves your device. Only details you fill in yourself
			for unmatched books are saved, in this browser, so you don't have to enter them again. Skip this
			and the author and month slides still work.
		</p>

		<div class="actions">
			{#if running}
				<button type="button" class="secondary" onclick={onStop}>Stop</button>
			{:else if canStart}
				<button type="button" class="primary" onclick={onStart}>{startLabel}</button>
			{/if}
		</div>

		{#if progress && (running || status === 'stopped')}
			<progress max={progress.total} value={progress.done} aria-labelledby="lookup-heading">
				{percent}%
			</progress>
		{/if}
	{/if}

	<p class="status" class:error={status === 'unavailable'} role="status" aria-live="polite">{message}</p>

	{#if unmatched.length > 0 && !running}
		<details class="unmatched">
			<summary>
				{plural(unmatched.length, 'book')} not found on Audible{filledCount > 0
					? ` (${filledCount} filled in by you)`
					: ''}
			</summary>
			<p>
				These count toward authors and months. Add their details to count them toward length,
				narrators and genres too.
			</p>
			<ul>
				{#each unmatched as item, index (item.key)}
					<ManualDetails
						{item}
						id="manual-{index}"
						{onFillFromAudible}
						onFillByHand={onFillByHand}
						onClear={onClearManual}
					/>
				{/each}
			</ul>
		</details>
	{/if}
</section>

<style>
	.lookup {
		display: grid;
		gap: 0.75rem;
	}

	h2 {
		margin: 0;
		font-family: var(--font-display);
		font-size: 1.375rem;
		color: var(--color-primary-800);
	}

	p {
		margin: 0;
	}

	.disclosure {
		padding: 0.75rem 1rem;
		border-left: 4px solid var(--color-primary-700);
		background: var(--color-surface);
	}

	.actions:empty {
		display: none;
	}

	button {
		font: inherit;
		font-weight: 600;
		padding: 0.625rem 1.25rem;
		border-radius: 0.5rem;
		cursor: pointer;
	}

	.primary {
		border: 2px solid var(--color-primary-700);
		background: var(--color-primary-700);
		color: var(--color-surface);
	}

	.primary:hover {
		background: var(--color-primary-800);
		border-color: var(--color-primary-800);
	}

	.secondary {
		border: 2px solid var(--color-primary-700);
		background: var(--color-surface);
		color: var(--color-primary-700);
	}

	button:focus-visible,
	summary:focus-visible {
		outline: 3px solid var(--color-focus);
		outline-offset: 2px;
	}

	progress {
		width: 100%;
		height: 0.75rem;
		accent-color: var(--color-primary-700);
	}

	.status:empty {
		display: none;
	}

	.status.error {
		padding: 0.75rem 1rem;
		border-radius: 0.5rem;
		background: var(--color-error-100);
		color: var(--color-error-700);
	}

	.unmatched summary {
		cursor: pointer;
		font-weight: 600;
	}

	.unmatched p {
		margin-top: 0.5rem;
		color: var(--color-ink-soft);
	}

	.unmatched ul {
		margin: 0.5rem 0 0;
		padding: 0;
		list-style: none;
	}
</style>
