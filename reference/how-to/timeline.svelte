<script lang="ts">
	import { goto } from '$app/navigation';
	import { ExportTutorial, type TutorialSection } from '$lib/components/tutorial';

	const sections: TutorialSection[] = [
		{
			id: 'mobile',
			title: 'Export from Libby App (Mobile)',
			description: 'Step-by-step guide for iOS and Android',
			badge: {
				text: 'Recommended',
				variant: 'recommended'
			},
			steps: [
				{
					title: 'Open the Libby App',
					description:
						'Launch Libby on your phone or tablet. Make sure you\'re signed in to your library account.',
					tip: 'If you have multiple library cards, make sure you\'re using the card you want to export data from'
				},
				{
					title: 'Go to Your Shelf',
					description:
						'Tap the <strong>Shelf</strong> icon at the bottom of the screen. It looks like books on a shelf.'
				},
				{
					title: 'Open the Actions Menu',
					description:
						'Tap the <strong>Actions</strong> button (three dots menu) in the top right corner of the Shelf screen.'
				},
				{
					title: 'Select Timeline',
					description:
						'In the Actions menu, tap <strong>Timeline</strong>. This will show your complete borrowing history.',
						tip: 'Timeline shows all your past borrows, including books you\'ve already returned. This gives Muse the most complete import data.'
				},
				{
					title: 'Export Your Timeline',
					description:
						'In the Timeline view, look for the <strong>Share</strong> or <strong>Export</strong> button (usually an arrow pointing up or three dots). Tap it to open export options.'
				},
				{
					title: 'Choose Export Format',
					description:
						'Select <strong>Export Timeline</strong> or <strong>Download as CSV</strong>. Choose where to save the file - you can save it to your device, cloud storage (Google Drive, iCloud), or email it to yourself.',
					note: '<strong>Supported formats:</strong> CSV (recommended), XLSX (Excel)<br><strong>File size:</strong> Usually under 1MB, even with years of reading history'
				},
				{
						title: 'Upload to Muse',
					description:
							'Once you have your exported file, come back here and upload it to add the books to Muse.',
					cta: {
						text: 'Upload Your Timeline File',
						href: '/upload'
					}
				}
			]
		},
		{
			id: 'web',
			title: 'Export from Browser',
			description: 'Use libbyapp.com on your computer',
			badge: {
				text: 'Alternative',
				variant: 'alternative'
			},
			steps: [
				{
					title: 'Visit libbyapp.com',
					description:
						'Open <a href="https://libbyapp.com" target="_blank" rel="noopener noreferrer">libbyapp.com</a> in your web browser (Chrome, Firefox, Safari, or Edge work best). Sign in with your library card if you haven\'t already.'
				},
				{
					title: 'Navigate to Your Shelf',
					description: 'Click on <strong>Shelf</strong> in the main navigation menu at the top of the page.'
				},
				{
					title: 'Access Timeline',
					description:
						'Click the menu icon (three horizontal lines or dots) and select <strong>Timeline</strong> to view your borrowing history.'
				},
				{
					title: 'Export Your Data',
					description:
						'Look for an <strong>Export</strong>, <strong>Download</strong>, or <strong>Share</strong> option near the top of the Timeline page. Click it and choose to download as CSV or Excel.',
					note: '<strong>Pro tip:</strong> The web version may have more export options than the mobile app, depending on your library system'
				},
				{
					title: 'Save the File',
					description:
						'Save the exported file to your computer. Remember where you saved it - you\'ll need to upload it in the next step!'
				},
				{
						title: 'Upload to Muse',
						description: 'Head to the upload page to process your Timeline data and review your library.',
					cta: {
						text: 'Continue to Upload',
						href: '/upload'
					}
				}
			]
		}
	];
</script>

<svelte:head>
	<title>How to Export Timeline from Libby - Muse</title>
	<meta
		name="description"
		content="Complete guide to exporting your reading Timeline from Libby. Get step-by-step instructions for mobile and web."
	/>
</svelte:head>

<div class="timeline-guide-page">
	<header class="page-header">
		<a href="/how-to" class="back-link">
			<svg
				width="20"
				height="20"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				aria-hidden="true"
			>
				<path d="M19 12H5M12 19l-7-7 7-7" />
			</svg>
			Back to Export Guides
		</a>
		<h1>Export Your Libby Timeline</h1>
		<p class="subtitle">The complete guide to downloading your reading history</p>
	</header>

	<main class="content">
		<section class="intro-card">
			<div class="intro-icon" aria-hidden="true">
				<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
					<path d="M12 2v20" />
					<circle cx="12" cy="12" r="10" />
				</svg>
			</div>
			<div class="intro-text">
				<h2>Why Export Timeline?</h2>
				<p>
					Your Libby <strong>Timeline</strong> contains your complete borrowing history, including
					checkout dates, return dates, and all the books you've borrowed over time. This gives you
						the most comprehensive data for your Muse library.
				</p>
			</div>
		</section>

		<ExportTutorial {sections} initialExpanded="mobile" />

		<section class="troubleshooting">
			<h2>Troubleshooting</h2>

			<div class="faq-list">
				<details class="faq-item">
					<summary>I can't find the Timeline option in my Libby app</summary>
					<p>The Timeline feature may be in different places depending on your app version:</p>
					<ul>
						<li>Shelf → Actions (three dots) → Timeline</li>
						<li>Shelf → Activity → Timeline</li>
						<li>Menu → Reading Journey or History</li>
					</ul>
					<p>
						Make sure your Libby app is updated to the latest version. If you still can't find it,
						try the web browser method instead.
					</p>
				</details>

				<details class="faq-item">
					<summary>My Timeline export is empty or only shows a few books</summary>
					<p>This can happen for several reasons:</p>
					<ul>
						<li>You recently started using Libby and don't have much history yet</li>
						<li>
							You're viewing a different library card (if you have multiple, switch to the one you
							want to export)
						</li>
						<li>Your library system may have limits on how far back the Timeline goes</li>
						<li>The export may have failed - try exporting again</li>
					</ul>
				</details>

				<details class="faq-item">
					<summary>What information is included in the Timeline export?</summary>
					<p>Timeline exports typically include:</p>
					<ul>
						<li>Book titles and authors</li>
						<li>Checkout dates</li>
						<li>Return dates (if returned)</li>
						<li>Format (ebook, audiobook, magazine)</li>
						<li>ISBN numbers (sometimes)</li>
					</ul>
					<p>
						The exact data depends on your library system, but Timeline gives you more detail than
						other export options.
					</p>
				</details>

				<details class="faq-item">
					<summary>Can I export data from multiple library cards?</summary>
					<p>
						Yes! Export Timeline from each library card separately, then upload all the files to
						Muse. We'll merge them into one library across all your
						libraries.
					</p>
				</details>

				<details class="faq-item">
					<summary>My exported file won't open</summary>
					<p>Try these solutions:</p>
					<ul>
						<li>
							If it's a CSV file, open it with a spreadsheet app (Excel, Google Sheets, Numbers)
						</li>
						<li>If it's corrupted, try exporting again from Libby</li>
						<li>Make sure you downloaded the complete file (check the file size isn't 0 KB)</li>
						<li>
							You don't need to open it. Upload the file directly to Muse and we'll
							process it for you
						</li>
					</ul>
				</details>
			</div>
		</section>

		<section class="cta-section">
			<h2>Ready to Import Your Timeline?</h2>
			<p>
				Once you have your Timeline export file, you're all set! Upload it and we'll show you your
				personalized reading statistics.
			</p>
			<button class="cta-button" onclick={() => goto('/upload')}>
				Upload Timeline File
				<svg
					width="20"
					height="20"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					aria-hidden="true"
				>
					<path d="M5 12h14M12 5l7 7-7 7" />
				</svg>
			</button>
		</section>
	</main>
</div>

<style>
	.timeline-guide-page {
		min-height: 100vh;
		background: var(--color-page-bg);
	}

	.page-header {
		background: linear-gradient(135deg, var(--color-primary-700) 0%, var(--color-warm-100) 100%);
		padding: 2rem 1.5rem 3rem;
		text-align: center;
	}

	.back-link {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		color: var(--color-warm-600);
		text-decoration: none;
		font-size: 0.7438rem;
		margin-bottom: 1.5rem;
		transition: color 0.2s;
	}

	.back-link:hover {
		color: var(--color-warm-900);
	}

	.page-header h1 {
		font-family: var(--font-display);
		font-size: 1.7rem;
		font-weight: 700;
		color: var(--color-warm-900);
		margin-bottom: 0.5rem;
	}

	.subtitle {
		color: var(--color-warm-600);
		font-size: 0.85rem;
	}

	.content {
		max-width: 800px;
		margin: 0 auto;
		padding: 2rem 1.5rem 4rem;
	}

	.intro-card {
		display: flex;
		gap: 1rem;
		background: white;
		border-radius: 12px;
		padding: 1.5rem;
		margin-bottom: 2rem;
		box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
	}

	.intro-icon {
		flex-shrink: 0;
		width: 48px;
		height: 48px;
		background: var(--color-primary-100);
		color: var(--color-primary-600);
		border-radius: 12px;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.intro-text h2 {
		font-family: var(--font-display);
		font-size: 0.9562rem;
		font-weight: 600;
		color: var(--color-warm-900);
		margin-bottom: 0.25rem;
	}

	.intro-text p {
		color: var(--color-warm-600);
		font-size: 0.7969rem;
		line-height: 1.5;
		margin: 0;
	}

	.intro-text strong {
		color: var(--color-warm-900);
	}

	.troubleshooting {
		margin-top: 3rem;
	}

	.troubleshooting h2 {
		font-family: var(--font-display);
		font-size: 1.275rem;
		font-weight: 700;
		color: var(--color-warm-900);
		margin-bottom: 1.5rem;
	}

	.faq-list {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}

	.faq-item {
		background: white;
		border-radius: 8px;
		box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
	}

	.faq-item summary {
		padding: 1rem 1.25rem;
		font-weight: 600;
		color: var(--color-warm-900);
		cursor: pointer;
		list-style: none;
	}

	.faq-item summary::-webkit-details-marker {
		display: none;
	}

	.faq-item summary::before {
		content: '+';
		display: inline-block;
		width: 1.25rem;
		font-weight: 400;
		color: var(--color-primary-500);
		margin-right: 0.5rem;
	}

	.faq-item[open] summary::before {
		content: '−';
	}

	.faq-item p,
	.faq-item ul {
		padding: 0 1.25rem 1rem;
		color: var(--color-warm-600);
		font-size: 0.7969rem;
		line-height: 1.6;
		margin: 0;
	}

	.faq-item ul {
		padding-left: 2.5rem;
		padding-bottom: 1rem;
	}

	.faq-item li {
		margin-bottom: 0.25rem;
	}

	.cta-section {
		margin-top: 3rem;
		text-align: center;
		padding: 3rem 2rem;
		background: white;
		border-radius: 16px;
		box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
	}

	.cta-section h2 {
		font-family: var(--font-display);
		font-size: 1.275rem;
		font-weight: 700;
		color: var(--color-warm-900);
		margin-bottom: 0.5rem;
	}

	.cta-section p {
		color: var(--color-warm-600);
		margin-bottom: 1.5rem;
	}

	.cta-button {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		background: var(--color-primary-500);
		color: white;
		font-weight: 600;
		font-size: 0.9562rem;
		padding: 1rem 2.5rem;
		border-radius: 9999px;
		border: none;
		cursor: pointer;
		transition: all 0.2s;
		box-shadow: 0 4px 14px rgba(245, 158, 11, 0.3);
	}

	.cta-button:hover {
		background: var(--color-primary-600);
		transform: translateY(-2px);
		box-shadow: 0 6px 20px rgba(245, 158, 11, 0.4);
	}

	.cta-button:focus-visible {
		outline: 2px solid var(--color-primary-700);
		outline-offset: 4px;
	}

	@media (max-width: 640px) {
		.page-header h1 {
			font-size: 1.275rem;
		}

		.intro-card {
			flex-direction: column;
		}

		.cta-button {
			font-size: 0.85rem;
			padding: 0.875rem 2rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.back-link,
		.cta-button {
			transition: none;
		}

		.cta-button:hover {
			transform: none;
		}
	}
</style>
