import type { RankedName, WrapBook, WrapMonth, WrapStats } from '#lib/schemas/index.ts';
import { formatHours, formatRuntime, monthName, plural } from '#lib/utils/format.ts';

/**
 * Which wrap slides a year gets, what each shows, and how each is described
 * to screen readers and named when downloaded. Rendering lives in
 * `components/slides`; this module has no DOM.
 */

export const SLIDE_SIZES = {
	story: { width: 1080, height: 1920, label: 'Story (1080 × 1920)' },
	square: { width: 1080, height: 1080, label: 'Square (1080 × 1080)' }
} as const;
export type SlideSize = keyof typeof SLIDE_SIZES;

export type TopSlideId = 'authors' | 'genres' | 'narrators';
export type MonthSlideId = 'busiest' | 'quietest';
export type SlideId = 'hours' | 'minutes' | TopSlideId | 'lengths' | MonthSlideId;

interface SlideBase {
	id: SlideId;
	/** Heading shown on the slide and in navigation */
	title: string;
	year: number;
}

export interface TopSlide extends SlideBase {
	kind: 'top';
	id: TopSlideId;
	items: RankedName[];
}

/** Fields shared by the hours and minutes slides: the same total, told two ways */
interface ListeningTotal {
	/** Sum of the known lengths of the year's books */
	totalMinutes: number;
	/** Books whose length is known, and all the year's books: the slide says so when they differ */
	booksWithRuntime: number;
	bookCount: number;
}

export interface HoursSlide extends SlideBase, ListeningTotal {
	kind: 'hours';
	id: 'hours';
}

export interface MinutesSlide extends SlideBase, ListeningTotal {
	kind: 'minutes';
	id: 'minutes';
}

export interface LengthsSlide extends SlideBase {
	kind: 'lengths';
	id: 'lengths';
	longest: WrapBook;
	shortest: WrapBook | null;
}

export interface MonthSlide extends SlideBase {
	kind: 'month';
	id: MonthSlideId;
	highlight: WrapMonth;
	months: WrapMonth[];
	/** The month still in progress (1–12), shown as "so far"; null for a finished year */
	inProgressMonth: number | null;
}

export type Slide = HoursSlide | MinutesSlide | TopSlide | LengthsSlide | MonthSlide;

/** A slide left out of the deck, and why, so the page can explain */
export interface SkippedSlide {
	id: SlideId;
	title: string;
	reason: string;
}

const TITLES: Record<SlideId, string> = {
	hours: 'Hours listened',
	minutes: 'Minutes listened',
	authors: 'Your top authors',
	genres: 'Your top genres',
	narrators: 'Your top narrators',
	lengths: 'Your longest and shortest books',
	busiest: 'Your busiest month',
	quietest: 'Your quietest month'
};

const NEEDS_LOOKUP = 'Needs book details: run the Audible lookup above.';

/**
 * The slides a year's stats can fill, in order, plus the ones left out.
 * A slide is left out rather than shown empty.
 */
export function buildSlides(stats: WrapStats): { slides: Slide[]; skipped: SkippedSlide[] } {
	const slides: Slide[] = [];
	const skipped: SkippedSlide[] = [];
	const base = (id: SlideId) => ({ title: TITLES[id], year: stats.year });
	const skip = (id: SlideId, reason: string) => skipped.push({ id, title: TITLES[id], reason });

	const total: ListeningTotal = {
		totalMinutes: stats.totalRuntimeMinutes,
		booksWithRuntime: stats.coverage.withRuntime,
		bookCount: stats.bookCount
	};
	if (stats.coverage.withRuntime > 0 && stats.totalRuntimeMinutes > 0) {
		slides.push({ kind: 'hours', id: 'hours', ...total, ...base('hours') });
		slides.push({ kind: 'minutes', id: 'minutes', ...total, ...base('minutes') });
	} else {
		const reason = stats.bookCount === 0 ? 'No books this year.' : NEEDS_LOOKUP;
		skip('hours', reason);
		skip('minutes', reason);
	}

	const tops: [TopSlideId, RankedName[], string][] = [
		['authors', stats.topAuthors, 'No authors in this year’s loans.'],
		['genres', stats.topGenres, NEEDS_LOOKUP],
		['narrators', stats.topNarrators, NEEDS_LOOKUP]
	];
	for (const [id, items, reason] of tops) {
		if (items.length > 0) slides.push({ kind: 'top', id, items, ...base(id) });
		else skip(id, stats.bookCount === 0 ? 'No books this year.' : reason);
	}

	if (stats.longestBook) {
		slides.push({
			kind: 'lengths',
			id: 'lengths',
			longest: stats.longestBook,
			shortest: stats.shortestBook,
			...base('lengths')
		});
	} else {
		skip('lengths', stats.bookCount === 0 ? 'No books this year.' : NEEDS_LOOKUP);
	}

	const inProgressMonth = stats.completeMonthCount < 12 ? stats.completeMonthCount + 1 : null;
	const months: [MonthSlideId, WrapMonth | null, string][] = [
		['busiest', stats.busiestMonth, 'No books this year.'],
		['quietest', stats.quietestMonth, 'Needs books in at least two finished months.']
	];
	for (const [id, highlight, reason] of months) {
		if (highlight) {
			slides.push({ kind: 'month', id, highlight, months: stats.months, inProgressMonth, ...base(id) });
		} else {
			skip(id, reason);
		}
	}

	return { slides, skipped };
}

/**
 * The big number on the hours slide: whole hours, or minutes under an hour.
 * "312" + "hours", "45" + "minutes".
 */
export function hoursFigure(totalMinutes: number): { value: string; unit: string } {
	if (totalMinutes < 59.5) {
		const minutes = Math.max(1, Math.round(totalMinutes));
		return { value: minutes.toLocaleString('en'), unit: minutes === 1 ? 'minute' : 'minutes' };
	}
	const hours = Math.round(totalMinutes / 60);
	return { value: formatHours(totalMinutes), unit: hours === 1 ? 'hour' : 'hours' };
}

/** "That's more than 13 days, nonstop." from 2 full days up; null below */
export function hoursComparison(totalMinutes: number): string | null {
	const days = Math.floor(totalMinutes / (24 * 60));
	return days >= 2 ? `That’s more than ${days.toLocaleString('en')} days, nonstop.` : null;
}

/** The big number on the minutes slide: "4,495" + "minutes", never rounded up to hours */
export function minutesFigure(totalMinutes: number): { value: string; unit: string } {
	const minutes = Math.max(1, Math.round(totalMinutes));
	return { value: minutes.toLocaleString('en'), unit: minutes === 1 ? 'minute' : 'minutes' };
}

/** "That's about 642 minutes per book." from two timed books up; null below, where it would only repeat the total */
export function minutesPerBook(slide: Pick<ListeningTotal, 'totalMinutes' | 'booksWithRuntime'>): string | null {
	if (slide.booksWithRuntime < 2) return null;
	const perBook = Math.round(slide.totalMinutes / slide.booksWithRuntime);
	return `That’s about ${perBook.toLocaleString('en')} minutes per book.`;
}

/** "Across the 140 of 160 books with a known length"; null when every book's length is known */
export function hoursCoverage(slide: Pick<ListeningTotal, 'booksWithRuntime' | 'bookCount'>): string | null {
	if (slide.booksWithRuntime >= slide.bookCount) return null;
	return `Across the ${slide.booksWithRuntime.toLocaleString('en')} of ${plural(
		slide.bookCount,
		'book'
	)} with a known length`;
}

function describeBook(book: WrapBook): string {
	const length = book.runtimeMinutes === null ? '' : `, ${formatRuntime(book.runtimeMinutes)}`;
	return `${book.title} by ${book.author}${length}`;
}

/** Everything a slide shows, as one sentence-style description for screen readers */
export function describeSlide(slide: Slide): string {
	switch (slide.kind) {
		case 'hours': {
			const { value, unit } = hoursFigure(slide.totalMinutes);
			const extras = [hoursComparison(slide.totalMinutes), hoursCoverage(slide)]
				.filter((text): text is string => text !== null)
				.map((text) => ` ${text.replace(/[^.]$/, '$&.')}`)
				.join('');
			return `${slide.title}, ${slide.year}: ${value} ${unit}.${extras}`;
		}
		case 'minutes': {
			const { value, unit } = minutesFigure(slide.totalMinutes);
			const extras = [minutesPerBook(slide), hoursCoverage(slide)]
				.filter((text): text is string => text !== null)
				.map((text) => ` ${text.replace(/[^.]$/, '$&.')}`)
				.join('');
			return `${slide.title}, ${slide.year}: ${value} ${unit}.${extras}`;
		}
		case 'top':
			return `${slide.title}, ${slide.year}: ${slide.items
				.map((item, index) => `${index + 1}. ${item.name}, ${plural(item.bookCount, 'book')}`)
				.join('; ')}.`;
		case 'lengths':
			return `${slide.title}, ${slide.year}. Longest: ${describeBook(slide.longest)}.${
				slide.shortest ? ` Shortest: ${describeBook(slide.shortest)}.` : ''
			}`;
		case 'month': {
			const soFar = slide.inProgressMonth ? ' so far' : '';
			return `${slide.title}, ${slide.year}${soFar}: ${monthName(slide.highlight.month)}, with ${plural(
				slide.highlight.bookCount,
				'book'
			)}.`;
		}
	}
}

/** Download name, e.g. "audy-2026-busiest-month-story.png" */
export function slideFilename(slide: Slide, size: SlideSize): string {
	const name: Record<SlideId, string> = {
		hours: 'hours-listened',
		minutes: 'minutes-listened',
		authors: 'top-authors',
		genres: 'top-genres',
		narrators: 'top-narrators',
		lengths: 'longest-and-shortest',
		busiest: 'busiest-month',
		quietest: 'quietest-month'
	};
	return `audy-${slide.year}-${name[slide.id]}-${size}`;
}
