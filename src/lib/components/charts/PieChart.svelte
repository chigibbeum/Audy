<script lang="ts">
	interface PieData {
		label: string;
		value: number;
		color: string;
	}

	interface Props {
		data: PieData[];
		/** Width of chart */
		width?: number;
		/** Height of chart */
		height?: number;
		/** Inner radius (for donut chart, 0 for pie) */
		innerRadius?: number;
		/** Outer radius */
		outerRadius?: number;
		/** Show center text */
		centerText?: string;
		/** Show center value */
		centerValue?: string | number;
		/** Additional CSS classes */
		class?: string;
	}

	let {
		data,
		width = 200,
		height = 200,
		innerRadius = 0,
		outerRadius = 80,
		centerText,
		centerValue,
		class: className = ''
	}: Props = $props();

	const total = $derived(data.reduce((sum, item) => sum + item.value, 0));
	const center = $derived({ x: width / 2, y: height / 2 });

	// Calculate segments with start and end angles
	const segments = $derived(() => {
		let currentAngle = 0;
		return data.map((item) => {
			const percentage = item.value / total;
			const angle = percentage * 360;
			const segment = {
				...item,
				startAngle: currentAngle,
				endAngle: currentAngle + angle,
				percentage: percentage * 100
			};
			currentAngle += angle;
			return segment;
		});
	});

	// Convert polar to cartesian coordinates
	function polarToCartesian(centerX: number, centerY: number, radius: number, angleInDegrees: number) {
		const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
		return {
			x: centerX + radius * Math.cos(angleInRadians),
			y: centerY + radius * Math.sin(angleInRadians)
		};
	}

	// Create arc path
	function describeArc(
		x: number,
		y: number,
		radius: number,
		startAngle: number,
		endAngle: number
	): string {
		const start = polarToCartesian(x, y, radius, endAngle);
		const end = polarToCartesian(x, y, radius, startAngle);
		const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
		return [
			'M',
			start.x,
			start.y,
			'A',
			radius,
			radius,
			0,
			largeArcFlag,
			0,
			end.x,
			end.y
		].join(' ');
	}

	// Create donut segment path
	function describeDonutSegment(
		x: number,
		y: number,
		innerR: number,
		outerR: number,
		startAngle: number,
		endAngle: number
	): string {
		const outerStart = polarToCartesian(x, y, outerR, endAngle);
		const outerEnd = polarToCartesian(x, y, outerR, startAngle);
		const innerStart = polarToCartesian(x, y, innerR, endAngle);
		const innerEnd = polarToCartesian(x, y, innerR, startAngle);
		const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';

		return [
			'M',
			outerStart.x,
			outerStart.y,
			'A',
			outerR,
			outerR,
			0,
			largeArcFlag,
			0,
			outerEnd.x,
			outerEnd.y,
			'L',
			innerEnd.x,
			innerEnd.y,
			'A',
			innerR,
			innerR,
			0,
			largeArcFlag,
			1,
			innerStart.x,
			innerStart.y,
			'Z'
		].join(' ');
	}
</script>

<svg class="pie-chart {className}" {width} {height} viewBox="0 0 {width} {height}">
	<!-- Segments -->
	{#each segments() as segment}
		<path
			d={innerRadius > 0
				? describeDonutSegment(
						center.x,
						center.y,
						innerRadius,
						outerRadius,
						segment.startAngle,
						segment.endAngle
					)
				: describeArc(center.x, center.y, outerRadius, segment.startAngle, segment.endAngle)}
			fill={segment.color}
			class="segment"
			role="img"
			aria-label="{segment.label}: {segment.value} ({segment.percentage.toFixed(1)}%)"
		>
			<title>{segment.label}: {segment.value}</title>
		</path>
	{/each}

	<!-- Center text -->
	{#if centerValue !== undefined || centerText}
		<g>
			{#if centerValue !== undefined}
				<text
					x={center.x}
					y={centerText ? center.y - 5 : center.y + 5}
					text-anchor="middle"
					class="center-value"
				>
					{centerValue}
				</text>
			{/if}
			{#if centerText}
				<text
					x={center.x}
					y={centerValue !== undefined ? center.y + 15 : center.y}
					text-anchor="middle"
					class="center-label"
				>
					{centerText}
				</text>
			{/if}
		</g>
	{/if}
</svg>

<style>
	.pie-chart {
		display: block;
	}

	.segment {
		transition: opacity 0.2s;
		cursor: pointer;
	}

	.segment:hover {
		opacity: 0.8;
	}

	.center-value {
		font-family: var(--font-display);
		font-size: 2.5rem;
		font-weight: 700;
		fill: var(--color-warm-900);
	}

	.center-label {
		font-size: 0.875rem;
		fill: var(--color-warm-600);
		text-transform: uppercase;
		letter-spacing: 0.05em;
		font-weight: 600;
	}

	@media (prefers-reduced-motion: reduce) {
		.segment {
			transition: none;
		}
	}
</style>
