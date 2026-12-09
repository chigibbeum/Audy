/** Display helpers shared by the import page, summaries and slides (English UI) */

/** "January" for 1 */
export function monthName(month: number): string {
	return new Date(2000, month - 1, 1).toLocaleString('en', { month: 'long' });
}

/** "1 book", "3 books" */
export function plural(count: number, word: string, pluralWord = `${word}s`): string {
	return `${count.toLocaleString('en')} ${count === 1 ? word : pluralWord}`;
}

/** "12 h 5 min", "45 min" */
export function formatRuntime(minutes: number): string {
	const rounded = Math.round(minutes);
	const hours = Math.floor(rounded / 60);
	const rest = rounded % 60;
	if (hours === 0) return `${rest} min`;
	return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** Whole hours, for totals: "1,234" */
export function formatHours(minutes: number): string {
	return Math.round(minutes / 60).toLocaleString('en');
}
