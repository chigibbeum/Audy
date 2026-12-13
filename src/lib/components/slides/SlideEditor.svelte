<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		open: boolean;
		/** e.g. "Slide 1 of 3: Your top authors" */
		counter: string;
		onPrevious: () => void;
		onNext: () => void;
		/** A live copy of the current slide */
		preview: Snippet;
		/** The editing controls */
		children: Snippet;
	}

	let { open = $bindable(), counter, onPrevious, onNext, preview, children }: Props = $props();

	let dialog = $state<HTMLDialogElement>();

	// The native dialog keeps focus inside, closes on Escape and hands focus back on close
	$effect(() => {
		if (!dialog) return;
		if (open && !dialog.open) dialog.showModal();
		else if (!open && dialog.open) dialog.close();
	});

	function onKeydown(event: KeyboardEvent) {
		if (event.target instanceof HTMLElement && event.target.closest('select, input')) return;
		if (event.key === 'ArrowRight') onNext();
		else if (event.key === 'ArrowLeft') onPrevious();
		else return;
		event.preventDefault();
	}
</script>

<!-- Clicks on the dimmed backdrop land on the dialog itself; clicks inside land on .sheet -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog
	bind:this={dialog}
	aria-labelledby="slide-editor-title"
	onclose={() => (open = false)}
	onclick={(event) => event.target === dialog && (open = false)}
	onkeydown={onKeydown}
>
	{#if open}
		<div class="sheet">
			<header>
				<h2 id="slide-editor-title">Edit slides</h2>
				<button type="button" class="close" aria-label="Close" onclick={() => (open = false)}>
					<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
						<path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
					</svg>
				</button>
			</header>

			<div class="body">
				<div class="preview">
					{@render preview()}
					<div class="nav">
						<button type="button" class="arrow" aria-label="Previous slide" onclick={onPrevious}>
							<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
								<path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" />
							</svg>
						</button>
						<p aria-live="polite">{counter}</p>
						<button type="button" class="arrow" aria-label="Next slide" onclick={onNext}>
							<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
								<path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" />
							</svg>
						</button>
					</div>
				</div>

				<div class="controls">
					{@render children()}
				</div>
			</div>

			<footer>
				<button type="button" class="done" onclick={() => (open = false)}>Done</button>
			</footer>
		</div>
	{/if}
</dialog>

<style>
	dialog {
		width: min(60rem, calc(100vw - 1.5rem));
		max-width: none;
		max-height: calc(100dvh - 1.5rem);
		padding: 0;
		border: none;
		border-radius: 1.25rem;
		background: var(--color-surface);
		color: var(--color-text);
		box-shadow: 0 24px 64px rgba(34, 20, 45, 0.3);
		overflow: hidden;
	}

	dialog::backdrop {
		background: rgba(34, 20, 45, 0.55);
		backdrop-filter: blur(2px);
	}

	dialog[open] {
		animation: rise 0.18s ease-out;
	}

	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(12px) scale(0.98);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		dialog[open] {
			animation: none;
		}
	}

	/* The page behind stays put while the editor is open */
	:global(html:has(dialog[open])) {
		overflow: hidden;
	}

	.sheet {
		display: flex;
		flex-direction: column;
		max-height: calc(100dvh - 1.5rem);
	}

	header,
	footer {
		flex: none;
		display: flex;
		align-items: center;
		padding: 0.875rem 1.25rem;
	}

	header {
		justify-content: space-between;
		border-bottom: 1px solid var(--color-border);
	}

	footer {
		justify-content: flex-end;
		border-top: 1px solid var(--color-border);
	}

	h2 {
		margin: 0;
		font-family: var(--font-display);
		font-size: 1.25rem;
		color: var(--color-primary-800);
	}

	/* The slide stays in view; only the controls scroll, so every change shows as it's made */
	.body {
		flex: 1;
		min-height: 0;
		display: grid;
		grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
		grid-template-rows: minmax(0, 1fr);
	}

	.preview {
		display: grid;
		align-content: start;
		gap: 0.75rem;
		padding: 1.25rem 0 1.25rem 1.25rem;
	}

	.nav {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
	}

	.nav p {
		margin: 0;
		font-size: 0.875rem;
		font-weight: 600;
		text-align: center;
	}

	.controls {
		display: grid;
		align-content: start;
		gap: 1.5rem;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 1.25rem;
	}

	button {
		font: inherit;
		cursor: pointer;
	}

	.close,
	.arrow {
		display: grid;
		place-items: center;
		flex: none;
		border: none;
		border-radius: 999px;
		background: transparent;
		color: var(--color-primary-700);
	}

	.close {
		width: 2.5rem;
		height: 2.5rem;
	}

	.arrow {
		width: 2.25rem;
		height: 2.25rem;
		border: 1.5px solid var(--color-primary-200);
	}

	.close:hover,
	.arrow:hover {
		background: var(--color-primary-50);
	}

	.done {
		font-weight: 600;
		padding: 0.5rem 1.5rem;
		border: 2px solid var(--color-primary-700);
		border-radius: 999px;
		background: var(--color-primary-700);
		color: var(--color-surface);
	}

	button:focus-visible {
		outline: 3px solid var(--color-focus);
		outline-offset: 2px;
	}

	/* Phones and tablets: slide fixed on top, controls scrolling below */
	@media (max-width: 52rem) {
		dialog {
			width: calc(100vw - 1rem);
			max-height: calc(100dvh - 1rem);
		}

		.sheet {
			max-height: calc(100dvh - 1rem);
		}

		.body {
			display: flex;
			flex-direction: column;
		}

		.preview {
			flex: none;
			gap: 0.5rem;
			padding: 0.75rem 1rem;
			border-bottom: 1px solid var(--color-border);
		}

		.controls {
			flex: 1;
			padding: 1rem;
		}

		.done {
			width: 100%;
		}
	}
</style>
