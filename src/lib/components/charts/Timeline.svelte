<script lang="ts">
	interface TimelineEvent {
		date: Date;
		label: string;
		description?: string;
		color?: string;
		icon?: string;
	}

	interface Props {
		data: TimelineEvent[];
		/** Width of chart */
		width?: number;
		/** Height of chart */
		height?: number;
		/** Orientation */
		orientation?: 'horizontal' | 'vertical';
		/** Show dates */
		showDates?: boolean;
		/** Default marker color */
		defaultColor?: string;
		/** Additional CSS classes */
		class?: string;
	}

	let {
		data,
		width = 600,
		height = 400,
		orientation = 'vertical',
		showDates = true,
		defaultColor = 'var(--color-primary-500)',
		class: className = ''
	}: Props = $props();

	// Sort events by date
	const sortedData = $derived([...data].sort((a, b) => a.date.getTime() - b.date.getTime()));

	// Chart dimensions
	const padding = { top: 40, right: 40, bottom: 40, left: 40 };
	const chartWidth = $derived(width - padding.left - padding.right);
	const chartHeight = $derived(height - padding.top - padding.bottom);

	// Calculate positions
	const events = $derived(() => {
		if (sortedData.length === 0) return [];

		const firstDate = sortedData[0].date.getTime();
		const lastDate = sortedData[sortedData.length - 1].date.getTime();
		const dateRange = lastDate - firstDate || 1;

		return sortedData.map((event, i) => {
			const position = (event.date.getTime() - firstDate) / dateRange;

			if (orientation === 'vertical') {
				const y = padding.top + position * chartHeight;
				const x = padding.left + chartWidth / 2;
				const labelX = i % 2 === 0 ? x + 30 : x - 30;
				const labelAnchor = i % 2 === 0 ? 'start' : 'end';

				return {
					...event,
					x,
					y,
					labelX,
					labelY: y, // Use y for vertical orientation
					labelAnchor,
					color: event.color || defaultColor
				};
			} else {
				const x = padding.left + position * chartWidth;
				const y = padding.top + chartHeight / 2;
				const labelY = i % 2 === 0 ? y - 30 : y + 30;
				const labelAnchor = 'middle';

				return {
					...event,
					x,
					y,
					labelX: x,
					labelY,
					labelAnchor,
					color: event.color || defaultColor
				};
			}
		});
	});

	// Format date
	function formatDate(date: Date): string {
		return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
	}
</script>

<svg class="timeline {className}" {width} {height} viewBox="0 0 {width} {height}">
	<!-- Timeline line -->
	{#if orientation === 'vertical'}
		<line
			x1={padding.left + chartWidth / 2}
			y1={padding.top}
			x2={padding.left + chartWidth / 2}
			y2={height - padding.bottom}
			stroke="var(--color-warm-300)"
			stroke-width="2"
			class="timeline-line"
		/>
	{:else}
		<line
			x1={padding.left}
			y1={padding.top + chartHeight / 2}
			x2={width - padding.right}
			y2={padding.top + chartHeight / 2}
			stroke="var(--color-warm-300)"
			stroke-width="2"
			class="timeline-line"
		/>
	{/if}

	<!-- Events -->
	{#each events() as event, i}
		<!-- Connector line to label -->
		{#if orientation === 'vertical'}
			<line
				x1={event.x}
				y1={event.y}
				x2={event.labelX}
				y2={event.y}
				stroke="var(--color-warm-300)"
				stroke-width="1"
				stroke-dasharray="2,2"
				class="connector-line"
			/>
		{:else}
			<line
				x1={event.x}
				y1={event.y}
				x2={event.labelX}
				y2={event.labelY}
				stroke="var(--color-warm-300)"
				stroke-width="1"
				stroke-dasharray="2,2"
				class="connector-line"
			/>
		{/if}

		<!-- Event marker -->
		<circle
			cx={event.x}
			cy={event.y}
			r="8"
			fill={event.color}
			class="event-marker"
			role="img"
			aria-label="{event.label}: {formatDate(event.date)}"
		>
			<title>{event.label}: {formatDate(event.date)}</title>
		</circle>

		<!-- Event label -->
		<g class="event-label-group">
			<text
				x={event.labelX}
				y={orientation === 'vertical' ? event.y - 5 : event.labelY - 10}
				text-anchor={event.labelAnchor}
				class="event-label"
			>
				{event.label}
			</text>

			{#if showDates}
				<text
					x={event.labelX}
					y={orientation === 'vertical' ? event.y + 10 : event.labelY + 5}
					text-anchor={event.labelAnchor}
					class="event-date"
				>
					{formatDate(event.date)}
				</text>
			{/if}

			{#if event.description}
				<text
					x={event.labelX}
					y={orientation === 'vertical' ? event.y + 25 : event.labelY + 20}
					text-anchor={event.labelAnchor}
					class="event-description"
				>
					{event.description}
				</text>
			{/if}
		</g>
	{/each}
</svg>

<style>
	.timeline {
		display: block;
	}

	.timeline-line {
		opacity: 0.5;
	}

	.connector-line {
		opacity: 0.3;
	}

	.event-marker {
		transition: r 0.2s;
		cursor: pointer;
		stroke: white;
		stroke-width: 2;
	}

	.event-marker:hover {
		r: 10;
	}

	.event-label {
		font-size: 0.875rem;
		font-weight: 600;
		fill: var(--color-warm-900);
	}

	.event-date {
		font-size: 0.75rem;
		fill: var(--color-warm-600);
	}

	.event-description {
		font-size: 0.75rem;
		fill: var(--color-warm-500);
		font-style: italic;
	}

	@media (prefers-reduced-motion: reduce) {
		.event-marker {
			transition: none;
		}
	}
</style>
