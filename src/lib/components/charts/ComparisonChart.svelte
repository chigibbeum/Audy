<script lang="ts">
	interface ComparisonData {
		label: string;
		current: number;
		previous: number;
	}

	interface Props {
		/** Data for comparison */
		data: ComparisonData[];
		/** Width of chart */
		width?: number;
		/** Height of chart */
		height?: number;
		/** Show value labels on bars */
		showValues?: boolean;
		/** Current period label */
		currentLabel?: string;
		/** Previous period label */
		previousLabel?: string;
		/** Current period color */
		currentColor?: string;
		/** Previous period color */
		previousColor?: string;
		/** Additional CSS classes */
		class?: string;
	}

	let {
		data,
		width = 600,
		height = 400,
		showValues = true,
		currentLabel = 'Current',
		previousLabel = 'Previous',
		currentColor = 'var(--color-primary-500)',
		previousColor = 'var(--color-secondary-400)',
		class: className = ''
	}: Props = $props();

	const maxValue = $derived(
		Math.max(...data.flatMap((d) => [d.current, d.previous]), 1)
	);
	const groupCount = $derived(data.length);

	// Chart dimensions
	const padding = { top: 40, right: 20, bottom: 60, left: 50 };
	const chartWidth = $derived(width - padding.left - padding.right);
	const chartHeight = $derived(height - padding.top - padding.bottom);

	// Calculate group and bar dimensions
	const groupWidth = $derived(chartWidth / groupCount);
	const barWidth = $derived(groupWidth * 0.35);
	const barGap = $derived(groupWidth * 0.05);

	// Calculate bar positions
	const bars = $derived(
		data.flatMap((item, groupIndex) => {
			const groupX = padding.left + groupIndex * groupWidth;
			const centerX = groupX + groupWidth / 2;

			const currentBarH = (item.current / maxValue) * chartHeight;
			const previousBarH = (item.previous / maxValue) * chartHeight;

			return [
				{
					type: 'current' as const,
					label: item.label,
					value: item.current,
					x: centerX - barWidth - barGap / 2,
					y: padding.top + chartHeight - currentBarH,
					width: barWidth,
					height: currentBarH,
					color: currentColor
				},
				{
					type: 'previous' as const,
					label: item.label,
					value: item.previous,
					x: centerX + barGap / 2,
					y: padding.top + chartHeight - previousBarH,
					width: barWidth,
					height: previousBarH,
					color: previousColor
				}
			];
		})
	);

	// Y-axis scale marks
	const yAxisMarks = $derived(() => {
		const marks = [];
		const step = maxValue > 10 ? Math.ceil(maxValue / 5) : 1;
		for (let i = 0; i <= maxValue; i += step) {
			marks.push({
				value: i,
				y: padding.top + chartHeight - (i / maxValue) * chartHeight
			});
		}
		return marks;
	});
</script>

<div class="comparison-chart-container {className}">
	<!-- Legend -->
	<div class="legend">
		<div class="legend-item">
			<span class="legend-color" style="background: {currentColor}"></span>
			<span class="legend-label">{currentLabel}</span>
		</div>
		<div class="legend-item">
			<span class="legend-color" style="background: {previousColor}"></span>
			<span class="legend-label">{previousLabel}</span>
		</div>
	</div>

	<svg class="comparison-chart" {width} {height} viewBox="0 0 {width} {height}" role="img" aria-label="Period comparison chart">
		<title>Comparison of {currentLabel} vs {previousLabel}</title>

		<!-- Grid lines -->
		{#each yAxisMarks() as mark}
			<line
				x1={padding.left}
				y1={mark.y}
				x2={width - padding.right}
				y2={mark.y}
				stroke="var(--color-warm-200)"
				stroke-width="1"
				stroke-dasharray="4,4"
			/>
			<text
				x={padding.left - 10}
				y={mark.y}
				text-anchor="end"
				dominant-baseline="middle"
				class="axis-value"
			>
				{mark.value}
			</text>
		{/each}

		<!-- X axis -->
		<line
			x1={padding.left}
			y1={padding.top + chartHeight}
			x2={width - padding.right}
			y2={padding.top + chartHeight}
			stroke="var(--color-warm-300)"
			stroke-width="2"
		/>

		<!-- Bars -->
		{#each bars as bar}
			<rect
				x={bar.x}
				y={bar.y}
				width={bar.width}
				height={bar.height}
				fill={bar.color}
				class="bar"
				rx="4"
				role="img"
				aria-label="{bar.label} ({bar.type}): {bar.value}"
			>
				<title>{bar.label} ({bar.type === 'current' ? currentLabel : previousLabel}): {bar.value}</title>
			</rect>

			<!-- Value labels -->
			{#if showValues && bar.value > 0}
				<text
					x={bar.x + bar.width / 2}
					y={bar.y - 5}
					text-anchor="middle"
					class="value-label"
				>
					{bar.value}
				</text>
			{/if}
		{/each}

		<!-- X-axis labels -->
		{#each data as item, i}
			<text
				x={padding.left + i * groupWidth + groupWidth / 2}
				y={height - padding.bottom + 25}
				text-anchor="middle"
				class="axis-label"
			>
				{item.label}
			</text>
		{/each}
	</svg>
</div>

<style>
	.comparison-chart-container {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.75rem;
	}

	.legend {
		display: flex;
		gap: 1.5rem;
		justify-content: center;
	}

	.legend-item {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.legend-color {
		width: 16px;
		height: 16px;
		border-radius: 4px;
	}

	.legend-label {
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--color-warm-700);
	}

	.comparison-chart {
		display: block;
		max-width: 100%;
		height: auto;
	}

	.bar {
		transition: opacity 0.2s;
		cursor: pointer;
	}

	.bar:hover {
		opacity: 0.8;
	}

	.value-label {
		font-size: 0.75rem;
		font-weight: 600;
		fill: var(--color-warm-700);
	}

	.axis-label {
		font-size: 0.8125rem;
		fill: var(--color-warm-600);
	}

	.axis-value {
		font-size: 0.75rem;
		fill: var(--color-warm-500);
	}

	@media (prefers-reduced-motion: reduce) {
		.bar {
			transition: none;
		}
	}
</style>
