<script lang="ts">
	import { tick } from 'svelte';

	import type { FillOutcome, UnmatchedBook } from '#lib/stores/wrap.store.ts';
	import { formatRuntime } from '#lib/utils/format.ts';
	import type { HandEntry } from '#lib/utils/metadata/manualEntry.ts';

	interface Props {
		item: UnmatchedBook;
		/** Unique per list item, for element ids */
		id: string;
		onFillFromAudible: (key: string, input: string) => Promise<FillOutcome>;
		/** Returns an error message, or null when saved */
		onFillByHand: (key: string, entry: HandEntry) => string | null;
		onClear: (key: string) => void;
	}

	let { item, id, onFillFromAudible, onFillByHand, onClear }: Props = $props();

	let editing = $state(false);
	let busy = $state(false);
	let error = $state('');
	let link = $state('');
	let entry = $state<HandEntry>({ hours: '', minutes: '', narrators: '', genre: '' });

	let openButton = $state<HTMLButtonElement>();
	let linkInput = $state<HTMLInputElement>();

	const searchUrl = $derived(
		`https://www.audible.com/search?${new URLSearchParams({ keywords: `${item.book.title} ${item.book.author}` })}`
	);

	/** "13 h 42 min · Louise Crawford · Literature & Fiction (from Audible)" */
	const filled = $derived.by(() => {
		const manual = item.manual;
		if (!manual) return '';
		const parts = [
			manual.runtimeMinutes ? formatRuntime(manual.runtimeMinutes) : null,
			manual.narrators.length ? manual.narrators.join(', ') : null,
			manual.genres[0]?.[0] ?? null
		].filter(Boolean);
		return `${parts.join(' · ') || 'No details'}${manual.asin ? ' (from Audible)' : ''}`;
	});

	const OUTCOME_MESSAGES: Record<Exclude<FillOutcome, 'ok'>, string> = {
		invalid: 'That doesn’t look like an Audible link or ASIN. Paste the address of the book’s Audible page.',
		'not-found': 'Audible’s US, UK and Australian stores don’t have that ASIN.',
		unavailable: 'Audible couldn’t be reached. Try again, or enter the details by hand.'
	};

	async function open() {
		const manual = item.manual;
		entry = {
			hours: manual?.runtimeMinutes ? String(Math.floor(manual.runtimeMinutes / 60)) : '',
			minutes: manual?.runtimeMinutes ? String(manual.runtimeMinutes % 60) : '',
			narrators: (manual?.narrators ?? item.book.narrators ?? []).join(', '),
			genre: manual?.genres[0]?.[0] ?? item.book.genre ?? ''
		};
		link = '';
		error = '';
		editing = true;
		await tick();
		linkInput?.focus();
	}

	async function close() {
		editing = false;
		error = '';
		await tick();
		openButton?.focus();
	}

	async function useLink(event: SubmitEvent) {
		event.preventDefault();
		busy = true;
		error = '';
		const outcome = await onFillFromAudible(item.key, link);
		busy = false;
		if (outcome === 'ok') await close();
		else error = OUTCOME_MESSAGES[outcome];
	}

	async function saveByHand(event: SubmitEvent) {
		event.preventDefault();
		const message = onFillByHand(item.key, entry);
		if (message) error = message;
		else await close();
	}

	async function remove() {
		onClear(item.key);
		await tick();
		openButton?.focus();
	}
</script>

<li class="item">
	<div class="heading">
		<span class="title">{item.book.title}</span>
		<span class="author">by {item.book.author}</span>
	</div>

	{#if !editing}
		{#if item.manual}
			<p class="filled"><span class="visually-hidden">Your details:</span> {filled}</p>
		{/if}
		<div class="row">
			<button type="button" class="link-button" bind:this={openButton} onclick={open}>
				{item.manual ? 'Edit details' : 'Add details'} <span class="visually-hidden">for {item.book.title}</span>
			</button>
			{#if item.manual}
				<button type="button" class="link-button" onclick={remove}>
					Remove <span class="visually-hidden">details for {item.book.title}</span>
				</button>
			{/if}
		</div>
	{:else}
		<div class="editor">
			<form onsubmit={useLink}>
				<label for="{id}-link">Audible link or ASIN</label>
				<p id="{id}-link-hint" class="hint">
					<a href={searchUrl} target="_blank" rel="noopener noreferrer">
						Search Audible for this book <span class="visually-hidden">(opens in a new tab)</span>
					</a>, open the right edition, and paste its address. UK and Australian Audible links work too.
				</p>
				<div class="row">
					<input
						id="{id}-link"
						type="text"
						inputmode="url"
						autocomplete="off"
						spellcheck="false"
						aria-describedby="{id}-link-hint"
						bind:value={link}
						bind:this={linkInput}
						required
					/>
					<button type="submit" class="primary" disabled={busy}>{busy ? 'Looking up…' : 'Use this edition'}</button>
				</div>
			</form>

			<form onsubmit={saveByHand}>
				<fieldset>
					<legend>Or enter by hand</legend>
					<div class="fields">
						<div class="field small">
							<label for="{id}-hours">Hours</label>
							<input id="{id}-hours" type="text" inputmode="numeric" bind:value={entry.hours} />
						</div>
						<div class="field small">
							<label for="{id}-minutes">Minutes</label>
							<input id="{id}-minutes" type="text" inputmode="numeric" bind:value={entry.minutes} />
						</div>
						<div class="field">
							<label for="{id}-narrators">Narrators <span class="hint">(separate with commas)</span></label>
							<input id="{id}-narrators" type="text" autocomplete="off" bind:value={entry.narrators} />
						</div>
						<div class="field">
							<label for="{id}-genre">Genre</label>
							<input id="{id}-genre" type="text" autocomplete="off" bind:value={entry.genre} />
						</div>
					</div>
					<div class="row">
						<button type="submit" class="secondary">Save</button>
						<button type="button" class="link-button" onclick={close}>Cancel</button>
					</div>
				</fieldset>
			</form>

			{#if error}
				<p class="error" role="alert">{error}</p>
			{/if}
		</div>
	{/if}
</li>

<style>
	.item {
		display: grid;
		gap: 0.375rem;
		padding: 0.75rem 0;
		border-bottom: 1px solid var(--color-border);
	}

	.item:last-child {
		border-bottom: none;
	}

	.title {
		font-weight: 600;
	}

	.author,
	.hint {
		color: var(--color-ink-soft);
	}

	p {
		margin: 0;
	}

	.filled {
		color: var(--color-success-700);
	}

	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1rem;
		align-items: center;
	}

	.editor {
		display: grid;
		gap: 1rem;
		padding: 0.75rem 1rem;
		border-left: 4px solid var(--color-primary-700);
		background: var(--color-surface);
	}

	form {
		display: grid;
		gap: 0.375rem;
	}

	fieldset {
		display: grid;
		gap: 0.75rem;
		margin: 0;
		padding: 0;
		border: none;
	}

	legend {
		padding: 0;
		margin-bottom: 0.375rem;
		font-weight: 600;
	}

	label {
		font-weight: 600;
	}

	.fields {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
	}

	.field {
		display: grid;
		gap: 0.25rem;
		flex: 1 1 12rem;
	}

	.field.small {
		flex: 0 0 5.5rem;
	}

	.field label {
		font-weight: 400;
	}

	input {
		font: inherit;
		min-width: 0;
		padding: 0.5rem 0.625rem;
		border: 1px solid var(--color-control-border);
		border-radius: 0.375rem;
		background: var(--color-surface);
		color: var(--color-ink);
	}

	form > .row input {
		flex: 1 1 16rem;
	}

	button {
		font: inherit;
		cursor: pointer;
	}

	.primary,
	.secondary {
		font-weight: 600;
		padding: 0.5rem 1rem;
		border-radius: 0.5rem;
		border: 2px solid var(--color-primary-700);
	}

	.primary {
		background: var(--color-primary-700);
		color: var(--color-surface);
	}

	.primary:hover:not(:disabled) {
		background: var(--color-primary-800);
		border-color: var(--color-primary-800);
	}

	.primary:disabled {
		cursor: progress;
		opacity: 0.75;
	}

	.secondary {
		background: var(--color-surface);
		color: var(--color-primary-700);
	}

	.link-button {
		padding: 0.25rem 0;
		border: none;
		background: none;
		color: var(--color-primary-700);
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}

	a {
		color: var(--color-primary-700);
	}

	button:focus-visible,
	input:focus-visible,
	a:focus-visible {
		outline: 3px solid var(--color-focus);
		outline-offset: 2px;
	}

	.error {
		padding: 0.5rem 0.75rem;
		border-radius: 0.5rem;
		background: var(--color-error-100);
		color: var(--color-error-700);
	}

	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
		border: 0;
	}
</style>
