<script lang="ts">
	import { slideOptions } from '#lib/stores/slideOptions.store.ts';
	import { COVER_MODES, coverIndexFor, type CoverChoice } from '#lib/utils/slides/coverChoice.ts';
	import type { TopSlide } from '#lib/utils/slides/slideDeck.ts';

	interface Props {
		slide: TopSlide;
		choice: CoverChoice;
		disabled?: boolean;
	}

	let { slide, choice, disabled = false }: Props = $props();

	/** Names with more than one book to pick from */
	const choosable = $derived(slide.items.filter((item) => item.covers.length > 1));
</script>

<fieldset class="covers" {disabled}>
	<legend>Covers on this slide</legend>
	<div class="row">
		<div class="modes">
			{#each COVER_MODES as option (option.mode)}
				<label>
					<input
						type="radio"
						name="cover-mode-{slide.id}"
						value={option.mode}
						checked={choice.mode === option.mode}
						onchange={() => slideOptions.setCoverMode(slide.id, option.mode)}
					/>
					{option.label}
				</label>
			{/each}
		</div>
		{#if choice.mode === 'shuffle'}
			<button type="button" onclick={() => slideOptions.reshuffle(slide.id)}>Shuffle again</button>
		{/if}
	</div>

	{#if choice.mode === 'choose'}
		{#if choosable.length === 0}
			<p class="note">Each name here has only one book this year, so there’s nothing to swap.</p>
		{:else}
			<ul class="picks">
				{#each choosable as item (item.name)}
					<li>
						<label>
							<span class="name">{item.name}</span>
							<select
								value={coverIndexFor(item, choice)}
								onchange={(event) => slideOptions.pickCover(slide.id, item.name, Number(event.currentTarget.value))}
							>
								{#each item.covers as book, index (index)}
									<option value={index}>{book.title}</option>
								{/each}
							</select>
						</label>
					</li>
				{/each}
			</ul>
		{/if}
	{/if}
</fieldset>

<style>
	.covers {
		margin: 0;
		padding: 0.75rem 1rem;
		border: 1px solid var(--color-primary-200);
		border-radius: 0.5rem;
		display: grid;
		gap: 0.75rem;
	}

	legend {
		padding: 0 0.25rem;
		font-weight: 600;
	}

	.row,
	.modes {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1rem;
	}

	.modes label {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		cursor: pointer;
	}

	input {
		accent-color: var(--color-primary-700);
	}

	button {
		font: inherit;
		font-weight: 600;
		padding: 0.375rem 0.875rem;
		border: 2px solid var(--color-primary-700);
		border-radius: 0.5rem;
		background: var(--color-surface);
		color: var(--color-primary-700);
		cursor: pointer;
	}

	.picks {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.5rem;
	}

	.picks label {
		display: grid;
		grid-template-columns: minmax(8rem, 14rem) minmax(0, 1fr);
		align-items: center;
		gap: 0.75rem;
	}

	.name {
		font-weight: 600;
		overflow-wrap: anywhere;
	}

	/* The browser's own arrow ignores rounded corners, so this draws its own */
	select {
		appearance: none;
		font: inherit;
		max-width: 100%;
		padding: 0.5rem 2.5rem 0.5rem 1rem;
		border: 1.5px solid var(--color-primary-200);
		border-radius: 999px;
		background-color: var(--color-surface);
		background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M4 6l4 4 4-4' fill='none' stroke='%23a32840' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
		background-repeat: no-repeat;
		background-position: right 0.875rem center;
		background-size: 1rem;
		color: inherit;
		cursor: pointer;
		transition:
			border-color 0.15s ease,
			box-shadow 0.15s ease;
	}

	select:hover {
		border-color: var(--color-primary-400);
		box-shadow: 0 2px 8px rgba(164, 40, 64, 0.12);
	}

	.note {
		margin: 0;
		font-size: 0.875rem;
		color: var(--color-ink-soft);
	}

	button:focus-visible,
	input:focus-visible,
	select:focus-visible {
		outline: 3px solid var(--color-focus);
		outline-offset: 2px;
	}

	button:disabled,
	fieldset:disabled label {
		cursor: progress;
		opacity: 0.6;
	}
</style>
