<script lang="ts">
	interface BarData {
		label: string;
		value: number;
		color?: string;
	}

	interface Props {
		data: BarData[];
		/** Width of chart */
		width?: number;
		/** Height of chart */
		height?: number;
		/** Orientation */
		orientation?: 'horizontal' | 'vertical';
		/** Show values on bars */
		showValues?: boolean;
		/** Default bar color */
		defaultColor?: string;
		/** Additional CSS classes */
		class?: string;
	}

	let {
		data,
		width = 600,
		height = 400,
		orientation = 'vertical',
		showValues = false,
		defaultColor = 'var(--color-primary-500)',
		class: className = ''
	}: Props = $props();

	const maxValue = $derived(Math.max(...data.map((d) => d.value), 1));
	const barCount = $derived(data.length);

	// Chart dimensions
	const padding = { top: 20, right: 20, bottom: 60, left: 80 };
	const chartWidth = $derived(width - padding.left - padding.right);
	const chartHeight = $derived(height - padding.top - padding.bottom);

	// Calculate bar dimensions
	const barWidth = $derived(
		orientation === 'vertical'
			? (chartWidth / barCount) * 0.8
			: undefined
	);
	const barHeight = $derived(
		orientation === 'horizontal'
			? (chartHeight / barCount) * 0.8
			: undefined
	);

	// Calculate positions
	const bars = $derived(
		data.map((item, i) => {
			if (orientation === 'vertical') {
				const x = padding.left + (i * chartWidth) / barCount + (chartWidth / barCount - barWidth!) / 2;
				const barH = (item.value / maxValue) * chartHeight;
				const y = padding.top + chartHeight - barH;
				return {
					...item,
					x,
					y,
					width: barWidth!,
					height: barH,
					color: item.color || defaultColor
				};
			} else {
				const y = padding.top + (i * chartHeight) / barCount + (chartHeight / barCount - barHeight!) / 2;
				const barW = (item.value / maxValue) * chartWidth;
				return {
					...item,
					x: padding.left,
					y,
					width: barW,
					height: barHeight!,
					color: item.color || defaultColor
				};
			}
		})
	);
</script>

<svg class="bar-chart {className}" {width} {height} viewBox="0 0 {width} {height}">
	<!-- Axes -->
	{#if orientation === 'vertical'}
		<!-- Y axis -->
		<line
			x1={padding.left}
			y1={padding.top}
			x2={padding.left}
			y2={height - padding.bottom}
			stroke="var(--color-warm-300)"
			stroke-width="2"
		/>
		<!-- X axis -->
		<line
			x1={padding.left}
			y1={height - padding.bottom}
			x2={width - padding.right}
			y2={height - padding.bottom}
			stroke="var(--color-warm-300)"
			stroke-width="2"
		/>
	{:else}
		<!-- Y axis -->
		<line
			x1={padding.left}
			y1={padding.top}
			x2={padding.left}
			y2={height - padding.bottom}
			stroke="var(--color-warm-300)"
			stroke-width="2"
		/>
		<!-- X axis -->
		<line
			x1={padding.left}
			y1={height - padding.bottom}
			x2={width - padding.right}
			y2={height - padding.bottom}
			stroke="var(--color-warm-300)"
			stroke-width="2"
		/>
	{/if}

	<!-- Bars -->
	{#each bars as bar}
		<rect
			x={bar.x}
			y={bar.y}
			width={bar.width}
			height={bar.height}
			fill={bar.color}
			class="bar"
			role="img"
			aria-label="{bar.label}: {bar.value}"
		>
			<title>{bar.label}: {bar.value}</title>
		</rect>

		<!-- Value labels -->
		{#if showValues}
			<text
				x={orientation === 'vertical' ? bar.x + bar.width / 2 : bar.x + bar.width + 5}
				y={orientation === 'vertical' ? bar.y - 5 : bar.y + bar.height / 2}
				text-anchor={orientation === 'vertical' ? 'middle' : 'start'}
				class="value-label"
				dominant-baseline="middle"
			>
				{bar.value}
			</text>
		{/if}
	{/each}

	<!-- Labels -->
	{#each bars as bar, i}
		<text
			x={orientation === 'vertical' ? bar.x + bar.width / 2 : padding.left - 10}
			y={orientation === 'vertical' ? height - padding.bottom + 20 : bar.y + bar.height / 2}
			text-anchor={orientation === 'vertical' ? 'middle' : 'end'}
			class="axis-label"
			dominant-baseline="middle"
		>
			{bar.label}
		</text>
	{/each}
</svg>

<style>
	.bar-chart {
		display: block;
	}

	.bar {
		transition: opacity 0.2s;
		cursor: pointer;
	}

	.bar:hover {
		opacity: 0.8;
	}

	.value-label {
		font-size: 0.875rem;
		font-weight: 600;
		fill: var(--color-warm-700);
	}

	.axis-label {
		font-size: 0.875rem;
		fill: var(--color-warm-600);
	}

	@media (prefers-reduced-motion: reduce) {
		.bar {
			transition: none;
		}
	}
</style>
