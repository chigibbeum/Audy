<script lang="ts">
	import { goto } from '$app/navigation';
	import { ExportTutorial, type TutorialSection } from '$lib/components/tutorial';

	const sections: TutorialSection[] = [
		{
			id: 'mobile',
			title: 'Export Tags from Libby App (Mobile)',
			description: 'Export your reading activity with custom tags',
			badge: {
				text: 'Recommended',
				variant: 'recommended'
			},
			steps: [
				{
					title: 'Open the Libby App',
					description:
						'Launch Libby on your phone or tablet and sign in to your library account.',
					tip: 'Make sure you\'re using the library card that has the tags you want to export'
				},
				{
					title: 'Navigate to Your Shelf',
					description:
						'Tap the <strong>Shelf</strong> icon at the bottom of the screen to view your borrowed books.'
				},
				{
					title: 'Access the Actions Menu',
					description:
						'Tap the <strong>Actions</strong> button (three dots) in the top right corner of your Shelf.'
				},
				{
					title: 'Select Export Option',
					description:
						'Look for one of these options in the menu:<br>• <strong>Export reading activity</strong><br>• <strong>Export lists & tags</strong><br>• <strong>Export activity</strong><br><br>The exact wording depends on your app version.',
					tip: 'If you don\'t see an export option, your library system may not support tag exports. Try the Timeline export instead!'
				},
				{
					title: 'Choose What to Include',
					description:
						'If prompted, include reading activity, custom tags, and ratings or reviews when available.',
					note: '<strong>Note:</strong> Some libraries may not track all of this data. Don\'t worry - we\'ll work with whatever information is available!'
				},
				{
					title: 'Save the Export File',
					description:
						'Choose where to save your exported file. You can save it to your device, cloud storage (Google Drive, iCloud), or email it to yourself.',
						note: '<strong>Supported formats:</strong> CSV (recommended), XLSX'
				},
				{
					title: 'Upload to Muse',
					description:
						'Once you have your exported file, upload it here to see your reading stats with tag insights!',
					cta: {
						text: 'Upload Your Tags File',
						href: '/upload'
					}
				}
			]
		},
		{
			id: 'web',
			title: 'Export from Browser',
			description: 'Export activity and tags from libbyapp.com',
			badge: {
				text: 'Alternative',
				variant: 'alternative'
			},
			steps: [
				{
					title: 'Visit libbyapp.com',
					description:
						'Open <a href="https://libbyapp.com" target="_blank" rel="noopener noreferrer">libbyapp.com</a> in your web browser and sign in with your library card.'
				},
				{
					title: 'Go to Your Shelf',
					description: 'Click on <strong>Shelf</strong> in the navigation menu.'
				},
				{
					title: 'Find Export Options',
					description:
						'Look for the menu icon (three dots or lines) and find export options. These might be under:<br>• <strong>Export activity</strong><br>• <strong>Download data</strong><br>• <strong>Settings</strong> → Data export'
				},
				{
					title: 'Select Export Format',
					description:
						'Choose your preferred export format (CSV is recommended) and confirm the export. The file will download to your computer.'
				},
				{
					title: 'Upload to Muse',
					description:
						'Head to the upload page to process your tags and activity data.',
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
	<title>How to Export Tags from Libby - Muse</title>
	<meta
		name="description"
		content="Learn how to export your reading activity and custom tags from Libby. Step-by-step guide for mobile and web."
	/>
</svelte:head>

<div class="tags-guide-page">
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
		<h1>Export Tags & Activity from Libby</h1>
		<p class="subtitle">Get your reading activity with custom tags and annotations</p>
	</header>

	<main class="content">
		<section class="intro-card">
			<div class="intro-icon" aria-hidden="true">
				<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
					<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
					<line x1="7" y1="7" x2="7.01" y2="7" />
				</svg>
			</div>
			<div class="intro-text">
				<h2>Why Export Tags?</h2>
				<p>
					If you've organized your Libby books with custom <strong>tags</strong>, <strong>ratings</strong>,
					or <strong>notes</strong>, this export method preserves that information. It's perfect for
					getting deeper insights into how you categorize and rate your reading!
				</p>
			</div>
		</section>

		<div class="info-banner">
			<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
				<circle cx="12" cy="12" r="10" />
				<path d="M12 16v-4M12 8h.01" />
			</svg>
			<div class="info-text">
				<strong>Don't have tags?</strong> If you haven't added custom tags to your books in Libby,
				we recommend using the
				<a href="/how-to/timeline">Timeline export</a> instead for more complete data.
			</div>
		</div>

		<ExportTutorial {sections} initialExpanded="mobile" />

		<section class="troubleshooting">
			<h2>Troubleshooting</h2>

			<div class="faq-list">
				<details class="faq-item">
					<summary>I don't see an option to export tags or activity</summary>
					<p>Tag export availability depends on your library system:</p>
					<ul>
						<li>Some library systems don't support tag/activity exports</li>
						<li>The feature may be in a different location depending on your app version</li>
						<li>Try updating your Libby app to the latest version</li>
						<li>
							<strong>Alternative:</strong> Use the
							<a href="/how-to/timeline">Timeline export</a> instead - it works for all libraries
						</li>
					</ul>
				</details>

				<details class="faq-item">
					<summary>What's the difference between Tags and Timeline exports?</summary>
					<p>Here's how they compare:</p>
					<ul>
						<li>
							<strong>Timeline:</strong> Complete borrowing history with dates. Best for overall
							reading stats.
						</li>
						<li>
							<strong>Tags:</strong> Includes your custom tags, ratings, and notes. Best if you've
							organized your library.
						</li>
						<li>
							<strong>Both:</strong> You can upload both types of files to get the most comprehensive
							your Muse library.
						</li>
					</ul>
				</details>

				<details class="faq-item">
					<summary>My tags export doesn't include checkout dates</summary>
					<p>
						Some tag exports focus on metadata (tags, ratings) without date information. For
						complete date data, also export your
						<a href="/how-to/timeline">Timeline</a>. When you upload both files, we'll merge them to
						give you the full picture!
					</p>
				</details>

				<details class="faq-item">
					<summary>What tag information is included in the export?</summary>
					<p>Tag exports typically include:</p>
					<ul>
						<li>Book titles and authors</li>
						<li>Custom tags you've added</li>
						<li>Star ratings (if you've rated books)</li>
						<li>Reading status (finished, started, DNF, etc.)</li>
						<li>Personal notes or reviews (if available)</li>
						<li>Format (ebook, audiobook, magazine)</li>
					</ul>
					<p>The exact data depends on your library system and what you've added to your books.</p>
				</details>

				<details class="faq-item">
					<summary>Can I export tags from multiple library cards?</summary>
					<p>
						Yes. Export from each library card separately, then upload all files together. Muse
						will combine them into one library across all your
						libraries.
					</p>
				</details>

				<details class="faq-item">
					<summary>I haven't used tags much in Libby - should I still export?</summary>
					<p>
						If you haven't added many custom tags, the
						<a href="/how-to/timeline">Timeline export</a> is a better choice. It gives you more
						complete borrowing history data for your Muse library.
					</p>
				</details>
			</div>
		</section>

		<section class="cta-section">
			<h2>Ready to See Your Tagged Reading Stats?</h2>
			<p>
				Upload your tags export to see how you've organized and rated your reading throughout the
				year!
			</p>
			<button class="cta-button" onclick={() => goto('/upload')}>
				Upload Tags File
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
	.tags-guide-page {
		min-height: 100vh;
		background: var(--color-page-bg);
	}

	.page-header {
		background: linear-gradient(135deg, var(--color-secondary-700) 0%, var(--color-warm-100) 100%);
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
		margin-bottom: 1rem;
		box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
	}

	.intro-icon {
		flex-shrink: 0;
		width: 48px;
		height: 48px;
		background: var(--color-secondary-100);
		color: var(--color-secondary-600);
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

	.info-banner {
		display: flex;
		gap: 0.75rem;
		background: var(--color-primary-50);
		border: 1px solid var(--color-primary-200);
		border-radius: 8px;
		padding: 1rem;
		margin-bottom: 2rem;
		color: var(--color-primary-800);
	}

	.info-banner svg {
		flex-shrink: 0;
		margin-top: 0.125rem;
		color: var(--color-primary-500);
	}

	.info-text {
		font-size: 0.7969rem;
		line-height: 1.5;
	}

	.info-text strong {
		font-weight: 600;
		color: var(--color-primary-900);
	}

	.info-text a {
		color: var(--color-primary-700);
		text-decoration: underline;
		font-weight: 500;
	}

	.info-text a:hover {
		color: var(--color-primary-900);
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

	.faq-item a {
		color: var(--color-primary-600);
		text-decoration: underline;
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
