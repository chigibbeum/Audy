<script lang="ts">
	import { slideOptions } from '#lib/stores/slideOptions.store.ts';
	import { SLIDE_THEMES } from '#lib/utils/slides/themes.ts';

	interface Props {
		disabled?: boolean;
	}

	let { disabled = false }: Props = $props();
</script>

<fieldset class="themes" {disabled}>
	<legend>Theme</legend>
	<div class="options">
		{#each SLIDE_THEMES as theme (theme.id)}
			<label class="option" class:selected={$slideOptions.theme === theme.id}>
				<input
					type="radio"
					name="slide-theme"
					value={theme.id}
					checked={$slideOptions.theme === theme.id}
					onchange={() => slideOptions.setTheme(theme.id)}
				/>
				<span
					class="swatch"
					aria-hidden="true"
					style:background={theme.colors.bg}
					style:border-color={theme.colors.bar}
				>
					<span class="dot" style:background={theme.colors.accent}></span>
					<span class="dot" style:background={theme.colors.fg}></span>
				</span>
				{theme.name}
			</label>
		{/each}
	</div>
</fieldset>

<style>
	.themes {
		margin: 0;
		padding: 0;
		border: none;
	}

	legend {
		padding: 0;
		margin-bottom: 0.5rem;
		font-weight: 600;
	}

	.options {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}

	.option {
		position: relative;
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

	.option:hover {
		border-color: var(--color-primary-400);
		box-shadow: 0 2px 8px rgba(164, 40, 64, 0.12);
	}

	.option.selected {
		border-color: var(--color-primary-700);
		box-shadow: 0 0 0 1px var(--color-primary-700);
		font-weight: 600;
	}

	/* The radio stays for keyboards and screen readers; the pill shows the choice */
	input {
		position: absolute;
		opacity: 0;
		width: 1px;
		height: 1px;
		margin: 0;
	}

	.option:has(input:focus-visible) {
		outline: 3px solid var(--color-focus);
		outline-offset: 2px;
	}

	.swatch {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 3px;
		width: 2rem;
		height: 2rem;
		border: 2px solid;
		border-radius: 999px;
	}

	.dot {
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 999px;
	}

	fieldset:disabled .option {
		cursor: progress;
		opacity: 0.6;
	}
</style>
