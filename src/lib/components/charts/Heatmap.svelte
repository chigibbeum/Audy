<script lang="ts">
	interface HeatmapCell {
		date: Date;
		value: number;
		label?: string;
	}

	interface Props {
		data: HeatmapCell[];
		/** Width of chart */
		width?: number;
		/** Height of chart */
		height?: number;
		/** Cell size */
		cellSize?: number;
		/** Gap between cells */
		cellGap?: number;
		/** Color scale (array of colors from low to high) */
		colorScale?: string[];
		/** Show month labels */
		showMonthLabels?: boolean;
		/** Show day labels */
		showDayLabels?: boolean;
		/** Additional CSS classes */
		class?: string;
	}

	let {
		data,
		width = 800,
		height = 150,
		cellSize = 12,
		cellGap = 3,
		colorScale = [
			'var(--color-warm-100)',
			'var(--color-primary-200)',
			'var(--color-primary-400)',
			'var(--color-primary-600)',
			'var(--color-primary-800)'
		],
		showMonthLabels = true,
		showDayLabels = true,
		class: className = ''
	}: Props = $props();

	const maxValue = $derived(Math.max(...data.map((d) => d.value), 1));
	const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
	const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

	// Group data by week and day
	const calendar = $derived(() => {
		if (data.length === 0) return { weeks: [], months: [] };

		// Sort by date
		const sorted = [...data].sort((a, b) => a.date.getTime() - b.date.getTime());
		const firstDate = sorted[0].date;
		const lastDate = sorted[sorted.length - 1].date;

		// Create a map for quick lookup
		const dataMap = new Map(sorted.map((d) => [d.date.toDateString(), d]));

		// Calculate weeks
		const weeks: { days: (HeatmapCell | null)[] }[] = [];
		let currentWeek: (HeatmapCell | null)[] = [];
		let currentDate = new Date(firstDate);

		// Start from the first Sunday before or on the first date
		const dayOfWeek = currentDate.getDay();
		currentDate.setDate(currentDate.getDate() - dayOfWeek);

		while (currentDate <= lastDate) {
			const dateStr = currentDate.toDateString();
			const cellData = dataMap.get(dateStr) || null;

			currentWeek.push(cellData);

			if (currentWeek.length === 7) {
				weeks.push({ days: currentWeek });
				currentWeek = [];
			}

			currentDate.setDate(currentDate.getDate() + 1);
		}

		// Add any remaining days
		if (currentWeek.length > 0) {
			while (currentWeek.length < 7) {
				currentWeek.push(null);
			}
			weeks.push({ days: currentWeek });
		}

		// Calculate month positions
		const months: { label: string; x: number }[] = [];
		let lastMonth = -1;

		weeks.forEach((week, weekIndex) => {
			const firstDay = week.days.find((d) => d !== null);
			if (firstDay) {
				const month = firstDay.date.getMonth();
				if (month !== lastMonth) {
					months.push({
						label: monthLabels[month],
						x: weekIndex * (cellSize + cellGap)
					});
					lastMonth = month;
				}
			}
		});

		return { weeks, months };
	});

	// Get color for a value
	function getColor(value: number): string {
		if (value === 0) return colorScale[0];
		const index = Math.min(Math.ceil((value / maxValue) * (colorScale.length - 1)), colorScale.length - 1);
		return colorScale[index];
	}

	// Calculate chart dimensions
	const padding = $derived({ top: showMonthLabels ? 20 : 5, right: 5, bottom: 5, left: showDayLabels ? 30 : 5 });
</script>

<svg class="heatmap {className}" {width} {height} viewBox="0 0 {width} {height}">
	<!-- Month labels -->
	{#if showMonthLabels}
		{#each calendar().months as month}
			<text
				x={padding.left + month.x}
				y={padding.top - 5}
				class="month-label"
				text-anchor="start"
			>
				{month.label}
			</text>
		{/each}
	{/if}

	<!-- Day labels -->
	{#if showDayLabels}
		{#each dayLabels as day, i}
			{#if i % 2 === 1}
				<!-- Only show every other day label to avoid crowding -->
				<text
					x={padding.left - 5}
					y={padding.top + i * (cellSize + cellGap) + cellSize / 2}
					class="day-label"
					text-anchor="end"
					dominant-baseline="middle"
				>
					{day}
				</text>
			{/if}
		{/each}
	{/if}

	<!-- Heatmap cells -->
	<g transform="translate({padding.left}, {padding.top})">
		{#each calendar().weeks as week, weekIndex}
			{#each week.days as cell, dayIndex}
				{@const x = weekIndex * (cellSize + cellGap)}
				{@const y = dayIndex * (cellSize + cellGap)}
				{#if cell}
					<rect
						{x}
						{y}
						width={cellSize}
						height={cellSize}
						fill={getColor(cell.value)}
						class="cell"
						rx="2"
						role="img"
						aria-label="{cell.label || cell.date.toLocaleDateString()}: {cell.value}"
					>
						<title>{cell.label || cell.date.toLocaleDateString()}: {cell.value}</title>
					</rect>
				{:else}
					<rect
						{x}
						{y}
						width={cellSize}
						height={cellSize}
						fill={colorScale[0]}
						class="cell empty"
						rx="2"
						opacity="0.3"
					/>
				{/if}
			{/each}
		{/each}
	</g>
</svg>

<style>
	.heatmap {
		display: block;
	}

	.cell {
		transition: opacity 0.2s;
		cursor: pointer;
	}

	.cell:hover {
		opacity: 0.8;
	}

	.cell.empty {
		cursor: default;
	}

	.month-label {
		font-size: 0.75rem;
		fill: var(--color-warm-600);
		font-weight: 600;
	}

	.day-label {
		font-size: 0.625rem;
		fill: var(--color-warm-500);
	}

	@media (prefers-reduced-motion: reduce) {
		.cell {
			transition: none;
		}
	}
</style>
