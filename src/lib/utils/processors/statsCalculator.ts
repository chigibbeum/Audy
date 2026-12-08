import type {
	Book,
	BookFormat,
	ReadingStats,
	SummaryStats,
	TemporalStats,
	ContentStats,
	ReadingMetrics,
	MonthlyData,
	WeekdayData,
	AuthorStat,
	GenreStat
} from '$lib/schemas';
import { evaluateAchievements } from '$lib/achievements';

const MONTH_NAMES = [
	'January', 'February', 'March', 'April', 'May', 'June',
	'July', 'August', 'September', 'October', 'November', 'December'
];

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/**
 * Calculates complete reading statistics from an array of books
 */
export function calculateStats(books: Book[], year?: number): ReadingStats {
	// Filter by year if specified
	const filteredBooks = year
		? books.filter((b) => b.checkoutDate.getFullYear() === year)
		: books;

	const targetYear = year || (filteredBooks.length > 0
		? getMostCommonYear(filteredBooks)
		: new Date().getFullYear());

	const summary = calculateSummary(filteredBooks);
	const temporal = calculateTemporal(filteredBooks);
	const content = calculateContent(filteredBooks);
	const reading = calculateReadingMetrics(filteredBooks);

	// Build stats object first (with empty achievements)
	const stats: ReadingStats = {
		year: targetYear,
		summary,
		temporal,
		content,
		reading,
		achievements: [],
		books: filteredBooks
	};

	// Evaluate achievements using the engine
	stats.achievements = evaluateAchievements(stats);

	return stats;
}

/**
 * Calculate summary statistics
 */
function calculateSummary(books: Book[]): SummaryStats {
	const totalBooks = books.length;
	const totalEbooks = books.filter((b) => b.format === 'ebook').length;
	const totalAudiobooks = books.filter((b) => b.format === 'audiobook').length;
	const totalMagazines = books.filter((b) => b.format === 'magazine').length;

	// Estimate completion rate based on borrow duration
	// Books borrowed for more than 3 days are likely "completed"
	const completedBooks = books.filter((b) => {
		if (!b.returnDate) return true; // Still reading = engaged
		const days = (b.returnDate.getTime() - b.checkoutDate.getTime()) / (1000 * 60 * 60 * 24);
		return days >= 3;
	}).length;

	const completionRate = totalBooks > 0 ? (completedBooks / totalBooks) * 100 : 0;

	// Determine favorite format
	let favoriteFormat: BookFormat = 'ebook';
	if (totalAudiobooks > totalEbooks && totalAudiobooks > totalMagazines) {
		favoriteFormat = 'audiobook';
	} else if (totalMagazines > totalEbooks && totalMagazines > totalAudiobooks) {
		favoriteFormat = 'magazine';
	}

	return {
		totalBooks,
		totalEbooks,
		totalAudiobooks,
		totalMagazines,
		completionRate: Math.round(completionRate),
		favoriteFormat
	};
}

/**
 * Calculate temporal/time-based statistics
 */
function calculateTemporal(books: Book[]): TemporalStats {
	// Monthly breakdown
	const monthlyBreakdown: MonthlyData[] = MONTH_NAMES.map((month, index) => ({
		month,
		monthNumber: index + 1,
		count: 0,
		ebooks: 0,
		audiobooks: 0
	}));

	// Weekday pattern
	const weekdayPattern: WeekdayData[] = WEEKDAY_NAMES.map((day, index) => ({
		day,
		dayNumber: index,
		count: 0
	}));

	// Process each book
	for (const book of books) {
		const month = book.checkoutDate.getMonth();
		const weekday = book.checkoutDate.getDay();

		monthlyBreakdown[month].count++;
		if (book.format === 'ebook') {
			monthlyBreakdown[month].ebooks++;
		} else if (book.format === 'audiobook') {
			monthlyBreakdown[month].audiobooks++;
		}

		weekdayPattern[weekday].count++;
	}

	// Find busiest month
	const busiestMonth = monthlyBreakdown.reduce((max, m) => (m.count > max.count ? m : max), monthlyBreakdown[0]);

	// Calculate longest streak
	const longestStreak = calculateLongestStreak(books);

	// Average per month (based on months with activity)
	const activeMonths = monthlyBreakdown.filter((m) => m.count > 0).length;
	const averagePerMonth = activeMonths > 0 ? books.length / activeMonths : 0;

	return {
		busiestMonth: busiestMonth.month,
		longestStreak,
		averagePerMonth: Math.round(averagePerMonth * 10) / 10,
		monthlyBreakdown,
		weekdayPattern
	};
}

/**
 * Calculate content-related statistics
 */
function calculateContent(books: Book[]): ContentStats {
	// Top authors
	const authorCounts = new Map<string, { count: number; titles: string[] }>();
	for (const book of books) {
		const author = book.author || 'Unknown';
		const existing = authorCounts.get(author) || { count: 0, titles: [] };
		existing.count++;
		existing.titles.push(book.title);
		authorCounts.set(author, existing);
	}

	const topAuthors: AuthorStat[] = Array.from(authorCounts.entries())
		.map(([name, data]) => ({ name, bookCount: data.count, titles: data.titles }))
		.sort((a, b) => b.bookCount - a.bookCount)
		.slice(0, 5);

	// Top genres
	const genreCounts = new Map<string, number>();
	for (const book of books) {
		if (book.genre) {
			genreCounts.set(book.genre, (genreCounts.get(book.genre) || 0) + 1);
		}
	}

	const totalWithGenre = Array.from(genreCounts.values()).reduce((a, b) => a + b, 0);
	const topGenres: GenreStat[] = Array.from(genreCounts.entries())
		.map(([genre, count]) => ({
			genre,
			count,
			percentage: totalWithGenre > 0 ? Math.round((count / totalWithGenre) * 100) : 0
		}))
		.sort((a, b) => b.count - a.count)
		.slice(0, 5);

	// Longest and shortest books
	const booksWithLength = books.filter((b) => b.pages || b.durationMinutes);
	let longestBook: Book | null = null;
	let shortestBook: Book | null = null;

	if (booksWithLength.length > 0) {
		longestBook = booksWithLength.reduce((max, b) => {
			const maxLength = max.pages || (max.durationMinutes ? max.durationMinutes / 2 : 0);
			const bLength = b.pages || (b.durationMinutes ? b.durationMinutes / 2 : 0);
			return bLength > maxLength ? b : max;
		});

		shortestBook = booksWithLength.reduce((min, b) => {
			const minLength = min.pages || (min.durationMinutes ? min.durationMinutes / 2 : Infinity);
			const bLength = b.pages || (b.durationMinutes ? b.durationMinutes / 2 : Infinity);
			return bLength < minLength ? b : min;
		});
	}

	// Diversity score (0-100 based on unique authors and genres)
	const uniqueAuthors = new Set(books.map((b) => b.author?.toLowerCase())).size;
	const uniqueGenres = new Set(books.filter((b) => b.genre).map((b) => b.genre?.toLowerCase())).size;
	const diversityScore = Math.min(100, Math.round(((uniqueAuthors + uniqueGenres * 2) / Math.max(books.length, 1)) * 50));

	return {
		topAuthors,
		topGenres,
		longestBook,
		shortestBook,
		diversityScore
	};
}

/**
 * Calculate reading metrics
 */
function calculateReadingMetrics(books: Book[]): ReadingMetrics {
	const ebooks = books.filter((b) => b.format === 'ebook');
	const audiobooks = books.filter((b) => b.format === 'audiobook');

	const totalPagesRead = ebooks.reduce((sum, b) => sum + (b.pages || 0), 0);
	const totalMinutesListened = audiobooks.reduce((sum, b) => sum + (b.durationMinutes || 0), 0);
	const totalHoursListened = Math.round((totalMinutesListened / 60) * 10) / 10;

	// Average book length
	const booksWithLength = books.filter((b) => b.pages || b.durationMinutes);
	const averageBookLength = booksWithLength.length > 0
		? Math.round(booksWithLength.reduce((sum, b) => sum + (b.pages || (b.durationMinutes || 0) / 2), 0) / booksWithLength.length)
		: 0;

	// Estimated reading speed (pages per day based on borrow duration)
	let estimatedReadingSpeed = 0;
	const ebooksWithData = ebooks.filter((b) => b.pages && b.returnDate);
	if (ebooksWithData.length > 0) {
		const totalDays = ebooksWithData.reduce((sum, b) => {
			const days = (b.returnDate!.getTime() - b.checkoutDate.getTime()) / (1000 * 60 * 60 * 24);
			return sum + Math.max(days, 1);
		}, 0);
		const totalPages = ebooksWithData.reduce((sum, b) => sum + (b.pages || 0), 0);
		estimatedReadingSpeed = Math.round(totalPages / totalDays);
	}

	return {
		totalPagesRead,
		totalHoursListened,
		averageBookLength,
		estimatedReadingSpeed
	};
}

/**
 * Calculate longest reading streak (consecutive days with activity)
 */
function calculateLongestStreak(books: Book[]): number {
	if (books.length === 0) return 0;

	// Get unique dates
	const dates = [...new Set(books.map((b) => b.checkoutDate.toISOString().split('T')[0]))].sort();

	if (dates.length === 0) return 0;
	if (dates.length === 1) return 1;

	let maxStreak = 1;
	let currentStreak = 1;

	for (let i = 1; i < dates.length; i++) {
		const prev = new Date(dates[i - 1]);
		const curr = new Date(dates[i]);
		const diffDays = (curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24);

		if (diffDays === 1) {
			currentStreak++;
			maxStreak = Math.max(maxStreak, currentStreak);
		} else {
			currentStreak = 1;
		}
	}

	return maxStreak;
}

/**
 * Get the most common year in the books
 */
function getMostCommonYear(books: Book[]): number {
	const yearCounts = new Map<number, number>();
	for (const book of books) {
		const year = book.checkoutDate.getFullYear();
		yearCounts.set(year, (yearCounts.get(year) || 0) + 1);
	}

	let maxYear = new Date().getFullYear();
	let maxCount = 0;
	for (const [year, count] of yearCounts) {
		if (count > maxCount) {
			maxCount = count;
			maxYear = year;
		}
	}

	return maxYear;
}

