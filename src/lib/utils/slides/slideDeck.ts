import type { RankedName, WrapBook, WrapMonth, WrapStats } from '#lib/schemas/index.ts';
import { formatRuntime, monthName, plural } from '#lib/utils/format.ts';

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
export type SlideId = TopSlideId | 'lengths' | MonthSlideId;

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

export type Slide = TopSlide | LengthsSlide | MonthSlide;

/** A slide left out of the deck, and why, so the page can explain */
export interface SkippedSlide {
	id: SlideId;
	title: string;
	reason: string;
}

const TITLES: Record<SlideId, string> = {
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

function describeBook(book: WrapBook): string {
	const length = book.runtimeMinutes === null ? '' : `, ${formatRuntime(book.runtimeMinutes)}`;
	return `${book.title} by ${book.author}${length}`;
}

/** Everything a slide shows, as one sentence-style description for screen readers */
export function describeSlide(slide: Slide): string {
	switch (slide.kind) {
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
		authors: 'top-authors',
		genres: 'top-genres',
		narrators: 'top-narrators',
		lengths: 'longest-and-shortest',
		busiest: 'busiest-month',
		quietest: 'quietest-month'
	};
	return `audy-${slide.year}-${name[slide.id]}-${size}`;
}
