/**
 * Period selection store.
 * Manages selected time periods for filtering and comparison.
 */

import { writable, derived, get } from 'svelte/store';

/** Period type options */
export type PeriodType = 'year' | 'month' | 'quarter' | 'custom';

/** A single time period */
export interface Period {
	type: PeriodType;
	year: number;
	month?: number; // 0-11 for months
	quarter?: number; // 1-4 for quarters
	startDate?: Date;
	endDate?: Date;
	label: string;
}

/** Period comparison mode */
export type ComparisonMode = 'none' | 'previous-year' | 'previous-period' | 'custom';

/** Period store state */
interface PeriodState {
	/** Currently selected period */
	selected: Period;
	/** Comparison period (if comparison enabled) */
	comparison: Period | null;
	/** Comparison mode */
	comparisonMode: ComparisonMode;
	/** Available years in the data */
	availableYears: number[];
}

/** Generate label for a period */
function generatePeriodLabel(period: Omit<Period, 'label'>): string {
	const months = [
		'January', 'February', 'March', 'April', 'May', 'June',
		'July', 'August', 'September', 'October', 'November', 'December'
	];

	switch (period.type) {
		case 'year':
			return String(period.year);
		case 'month':
			return `${months[period.month!]} ${period.year}`;
		case 'quarter':
			return `Q${period.quarter} ${period.year}`;
		case 'custom':
			if (period.startDate && period.endDate) {
				const start = period.startDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
				const end = period.endDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
				return `${start} - ${end}`;
			}
			return 'Custom Range';
		default:
			return String(period.year);
	}
}

/** Create a year period */
export function createYearPeriod(year: number): Period {
	return {
		type: 'year',
		year,
		startDate: new Date(year, 0, 1),
		endDate: new Date(year, 11, 31, 23, 59, 59),
		label: String(year)
	};
}

/** Create a month period */
export function createMonthPeriod(year: number, month: number): Period {
	const lastDay = new Date(year, month + 1, 0).getDate();
	return {
		type: 'month',
		year,
		month,
		startDate: new Date(year, month, 1),
		endDate: new Date(year, month, lastDay, 23, 59, 59),
		label: generatePeriodLabel({ type: 'month', year, month })
	};
}

/** Create a quarter period */
export function createQuarterPeriod(year: number, quarter: number): Period {
	const startMonth = (quarter - 1) * 3;
	const endMonth = startMonth + 2;
	const lastDay = new Date(year, endMonth + 1, 0).getDate();
	return {
		type: 'quarter',
		year,
		quarter,
		startDate: new Date(year, startMonth, 1),
		endDate: new Date(year, endMonth, lastDay, 23, 59, 59),
		label: `Q${quarter} ${year}`
	};
}

/** Create a custom period */
export function createCustomPeriod(startDate: Date, endDate: Date): Period {
	return {
		type: 'custom',
		year: startDate.getFullYear(),
		startDate,
		endDate,
		label: generatePeriodLabel({ type: 'custom', year: startDate.getFullYear(), startDate, endDate })
	};
}

/** Get the previous period for comparison */
export function getPreviousPeriod(period: Period): Period {
	switch (period.type) {
		case 'year':
			return createYearPeriod(period.year - 1);
		case 'month':
			const prevMonth = period.month! === 0 ? 11 : period.month! - 1;
			const prevYear = period.month! === 0 ? period.year - 1 : period.year;
			return createMonthPeriod(prevYear, prevMonth);
		case 'quarter':
			const prevQuarter = period.quarter! === 1 ? 4 : period.quarter! - 1;
			const prevQYear = period.quarter! === 1 ? period.year - 1 : period.year;
			return createQuarterPeriod(prevQYear, prevQuarter);
		case 'custom':
			if (period.startDate && period.endDate) {
				const duration = period.endDate.getTime() - period.startDate.getTime();
				const newEnd = new Date(period.startDate.getTime() - 1);
				const newStart = new Date(newEnd.getTime() - duration);
				return createCustomPeriod(newStart, newEnd);
			}
			return createYearPeriod(period.year - 1);
		default:
			return createYearPeriod(period.year - 1);
	}
}

/** Get the same period from previous year */
export function getSamePeriodPreviousYear(period: Period): Period {
	switch (period.type) {
		case 'year':
			return createYearPeriod(period.year - 1);
		case 'month':
			return createMonthPeriod(period.year - 1, period.month!);
		case 'quarter':
			return createQuarterPeriod(period.year - 1, period.quarter!);
		case 'custom':
			if (period.startDate && period.endDate) {
				const newStart = new Date(period.startDate);
				newStart.setFullYear(newStart.getFullYear() - 1);
				const newEnd = new Date(period.endDate);
				newEnd.setFullYear(newEnd.getFullYear() - 1);
				return createCustomPeriod(newStart, newEnd);
			}
			return createYearPeriod(period.year - 1);
		default:
			return createYearPeriod(period.year - 1);
	}
}

/** Default state */
const currentYear = new Date().getFullYear();
const defaultState: PeriodState = {
	selected: createYearPeriod(currentYear),
	comparison: null,
	comparisonMode: 'none',
	availableYears: [currentYear]
};

/** Create the period store */
function createPeriodStore() {
	const { subscribe, set, update } = writable<PeriodState>(defaultState);

	return {
		subscribe,

		/** Set the selected period */
		setSelected(period: Period) {
			update((state) => {
				// Update comparison period if comparison is enabled
				let comparison = state.comparison;
				if (state.comparisonMode === 'previous-year') {
					comparison = getSamePeriodPreviousYear(period);
				} else if (state.comparisonMode === 'previous-period') {
					comparison = getPreviousPeriod(period);
				}
				return { ...state, selected: period, comparison };
			});
		},

		/** Select a year */
		selectYear(year: number) {
			this.setSelected(createYearPeriod(year));
		},

		/** Select a month */
		selectMonth(year: number, month: number) {
			this.setSelected(createMonthPeriod(year, month));
		},

		/** Select a quarter */
		selectQuarter(year: number, quarter: number) {
			this.setSelected(createQuarterPeriod(year, quarter));
		},

		/** Select a custom date range */
		selectCustomRange(startDate: Date, endDate: Date) {
			this.setSelected(createCustomPeriod(startDate, endDate));
		},

		/** Set comparison mode */
		setComparisonMode(mode: ComparisonMode) {
			update((state) => {
				let comparison: Period | null = null;

				if (mode === 'previous-year') {
					comparison = getSamePeriodPreviousYear(state.selected);
				} else if (mode === 'previous-period') {
					comparison = getPreviousPeriod(state.selected);
				}

				return { ...state, comparisonMode: mode, comparison };
			});
		},

		/** Set custom comparison period */
		setCustomComparison(period: Period) {
			update((state) => ({
				...state,
				comparisonMode: 'custom',
				comparison: period
			}));
		},

		/** Clear comparison */
		clearComparison() {
			update((state) => ({
				...state,
				comparisonMode: 'none',
				comparison: null
			}));
		},

		/** Set available years from data */
		setAvailableYears(years: number[]) {
			update((state) => ({
				...state,
				availableYears: years.sort((a, b) => b - a) // Newest first
			}));
		},

		/** Reset to defaults */
		reset() {
			set(defaultState);
		},

		/** Get current state */
		getState(): PeriodState {
			return get({ subscribe });
		}
	};
}

/** The period store instance */
export const periodStore = createPeriodStore();

/** Derived store for just the selected period */
export const selectedPeriod = derived(periodStore, ($store) => $store.selected);

/** Derived store for comparison period */
export const comparisonPeriod = derived(periodStore, ($store) => $store.comparison);

/** Derived store for available years */
export const availableYears = derived(periodStore, ($store) => $store.availableYears);

/** Check if a date falls within a period */
export function isDateInPeriod(date: Date, period: Period): boolean {
	if (!period.startDate || !period.endDate) {
		// Fallback for periods without explicit dates
		const year = date.getFullYear();
		const month = date.getMonth();

		switch (period.type) {
			case 'year':
				return year === period.year;
			case 'month':
				return year === period.year && month === period.month;
			case 'quarter':
				const quarter = Math.floor(month / 3) + 1;
				return year === period.year && quarter === period.quarter;
			default:
				return year === period.year;
		}
	}

	return date >= period.startDate && date <= period.endDate;
}

/** Get all months in a year as periods */
export function getMonthsInYear(year: number): Period[] {
	return Array.from({ length: 12 }, (_, i) => createMonthPeriod(year, i));
}

/** Get all quarters in a year as periods */
export function getQuartersInYear(year: number): Period[] {
	return Array.from({ length: 4 }, (_, i) => createQuarterPeriod(year, i + 1));
}
