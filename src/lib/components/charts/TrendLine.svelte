<script lang="ts">
	interface TrendPoint {
		label: string;
		value: number;
	}

	interface Props {
		/** Data points for the trend */
		data: TrendPoint[];
		/** Width of chart */
		width?: number;
		/** Height of chart */
		height?: number;
		/** Line color */
		lineColor?: string;
		/** Fill area under line */
		showFill?: boolean;
		/** Fill color (with opacity) */
		fillColor?: string;
		/** Show data points */
		showPoints?: boolean;
		/** Show value labels */
		showValues?: boolean;
		/** Point radius */
		pointRadius?: number;
		/** Line stroke width */
		strokeWidth?: number;
		/** Smooth line (curved) vs straight */
		smooth?: boolean;
		/** Additional CSS classes */
		class?: string;
	}

	let {
		data,
		width = 600,
		height = 200,
		lineColor = 'var(--color-primary-500)',
		showFill = true,
		fillColor = 'var(--color-primary-100)',
		showPoints = true,
		showValues = false,
		pointRadius = 5,
		strokeWidth = 2.5,
		smooth = true,
		class: className = ''
	}: Props = $props();

	// Chart dimensions
	const padding = { top: 30, right: 30, bottom: 40, left: 50 };
	const chartWidth = $derived(width - padding.left - padding.right);
	const chartHeight = $derived(height - padding.top - padding.bottom);

	const maxValue = $derived(Math.max(...data.map((d) => d.value), 1));
	const minValue = $derived(Math.min(...data.map((d) => d.value), 0));
	const valueRange = $derived(maxValue - minValue || 1);

	// Calculate point positions
	const points = $derived(
		data.map((point, i) => {
			const x = padding.left + (i / (data.length - 1 || 1)) * chartWidth;
			const y = padding.top + chartHeight - ((point.value - minValue) / valueRange) * chartHeight;
			return {
				...point,
				x,
				y
			};
		})
	);

	// Create path for the line
	function createLinePath(pts: typeof points): string {
		if (pts.length === 0) return '';
		if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;

		if (!smooth) {
			return pts.map((p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `L ${p.x} ${p.y}`)).join(' ');
		}

		// Smooth curve using cardinal spline approximation
		let path = `M ${pts[0].x} ${pts[0].y}`;

		for (let i = 0; i < pts.length - 1; i++) {
			const p0 = pts[Math.max(0, i - 1)];
			const p1 = pts[i];
			const p2 = pts[i + 1];
			const p3 = pts[Math.min(pts.length - 1, i + 2)];

			const cp1x = p1.x + (p2.x - p0.x) / 6;
			const cp1y = p1.y + (p2.y - p0.y) / 6;
			const cp2x = p2.x - (p3.x - p1.x) / 6;
			const cp2y = p2.y - (p3.y - p1.y) / 6;

			path += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
		}

		return path;
	}

	// Create path for the filled area
	function createFillPath(pts: typeof points): string {
		if (pts.length === 0) return '';

		const linePath = createLinePath(pts);
		const baseY = padding.top + chartHeight;

		return `${linePath} L ${pts[pts.length - 1].x} ${baseY} L ${pts[0].x} ${baseY} Z`;
	}

	const linePath = $derived(createLinePath(points));
	const fillPath = $derived(createFillPath(points));

	// Y-axis scale marks
	const yAxisMarks = $derived(() => {
		const marks = [];
		const numMarks = 4;
		for (let i = 0; i <= numMarks; i++) {
			const value = minValue + (i / numMarks) * valueRange;
			const y = padding.top + chartHeight - (i / numMarks) * chartHeight;
			marks.push({
				value: Math.round(value),
				y
			});
		}
		return marks;
	});

	// Calculate overall trend
	const trend = $derived(() => {
		if (data.length < 2) return 'same';
		const firstHalf = data.slice(0, Math.ceil(data.length / 2));
		const secondHalf = data.slice(Math.floor(data.length / 2));

		const firstAvg = firstHalf.reduce((sum, p) => sum + p.value, 0) / firstHalf.length;
		const secondAvg = secondHalf.reduce((sum, p) => sum + p.value, 0) / secondHalf.length;

		if (secondAvg > firstAvg * 1.05) return 'up';
		if (secondAvg < firstAvg * 0.95) return 'down';
		return 'same';
	});
</script>

<div class="trend-line-container {className}">
	<svg class="trend-line" {width} {height} viewBox="0 0 {width} {height}" role="img" aria-label="Trend line chart">
		<title>Trend visualization</title>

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
			stroke-width="1"
		/>

		<!-- Fill area -->
		{#if showFill}
			<path
				d={fillPath}
				fill={fillColor}
				class="trend-fill"
			/>
		{/if}

		<!-- Line -->
		<path
			d={linePath}
			fill="none"
			stroke={lineColor}
			stroke-width={strokeWidth}
			stroke-linecap="round"
			stroke-linejoin="round"
			class="trend-path"
		/>

		<!-- Data points -->
		{#if showPoints}
			{#each points as point, i}
				<circle
					cx={point.x}
					cy={point.y}
					r={pointRadius}
					fill="white"
					stroke={lineColor}
					stroke-width={strokeWidth}
					class="trend-point"
					role="img"
					aria-label="{point.label}: {point.value}"
				>
					<title>{point.label}: {point.value}</title>
				</circle>
			{/each}
		{/if}

		<!-- Value labels -->
		{#if showValues}
			{#each points as point}
				<text
					x={point.x}
					y={point.y - pointRadius - 8}
					text-anchor="middle"
					class="value-label"
				>
					{point.value}
				</text>
			{/each}
		{/if}

		<!-- X-axis labels -->
		{#each points as point, i}
			{#if data.length <= 12 || i % Math.ceil(data.length / 12) === 0}
				<text
					x={point.x}
					y={height - padding.bottom + 20}
					text-anchor="middle"
					class="axis-label"
				>
					{point.label}
				</text>
			{/if}
		{/each}
	</svg>

	<!-- Trend indicator -->
	<div class="trend-indicator" class:trend-up={trend() === 'up'} class:trend-down={trend() === 'down'} class:trend-same={trend() === 'same'}>
		<span class="trend-icon">
			{#if trend() === 'up'}
				<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
					<polyline points="17 7 7 17 17 17 17 7" />
				</svg>
			{:else if trend() === 'down'}
				<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
					<polyline points="7 17 17 7 7 7 7 17" />
				</svg>
			{:else}
				<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
					<line x1="5" y1="12" x2="19" y2="12" />
				</svg>
			{/if}
		</span>
		<span class="trend-text">
			{#if trend() === 'up'}
				Upward trend
			{:else if trend() === 'down'}
				Downward trend
			{:else}
				Stable
			{/if}
		</span>
	</div>
</div>

<style>
	.trend-line-container {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.75rem;
	}

	.trend-line {
		display: block;
		max-width: 100%;
		height: auto;
	}

	.trend-fill {
		opacity: 0.5;
	}

	.trend-path {
		transition: stroke-dashoffset 1s ease-out;
	}

	.trend-point {
		transition: r 0.2s;
		cursor: pointer;
	}

	.trend-point:hover {
		r: 7;
	}

	.value-label {
		font-size: 0.75rem;
		font-weight: 600;
		fill: var(--color-warm-700);
	}

	.axis-label {
		font-size: 0.6875rem;
		fill: var(--color-warm-500);
	}

	.axis-value {
		font-size: 0.6875rem;
		fill: var(--color-warm-400);
	}

	.trend-indicator {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		padding: 0.375rem 0.75rem;
		border-radius: 9999px;
		font-size: 0.8125rem;
		font-weight: 600;
	}

	.trend-up {
		background: var(--color-success-100, #dcfce7);
		color: var(--color-success-700, #15803d);
	}

	.trend-down {
		background: var(--color-warning-100, #ffedd5);
		color: var(--color-warning-700, #c2410c);
	}

	.trend-same {
		background: var(--color-warm-100);
		color: var(--color-warm-600);
	}

	.trend-icon {
		display: flex;
		align-items: center;
	}

	.trend-text {
		line-height: 1;
	}

	@media (prefers-reduced-motion: reduce) {
		.trend-path {
			transition: none;
		}

		.trend-point {
			transition: none;
		}
	}
</style>
