<svelte:head>
	<title>Export your Libby timeline · Audy</title>
</svelte:head>

<main class="guide">
	<p><a href="/">← Back to Audy</a></p>

	<h1>Export your Libby timeline</h1>
	<p class="lead">
		Libby keeps a timeline of everything you borrow. Export it once and Audy turns it into your year
		in review.
	</p>

	<h2>In the Libby app or at libbyapp.com</h2>
	<ol>
		<li>Open <strong>Shelf</strong>, then <strong>Timeline</strong>.</li>
		<li>Open the <strong>Actions</strong> menu on the timeline and choose <strong>Export Timeline</strong>.</li>
		<li>
			Choose <strong>Data</strong> (a JSON file). A spreadsheet (CSV) also works, but it doesn't say
			which loans were audiobooks, so length, narrator and genre slides stay empty.
		</li>
		<li>Save the file, then come back and drop it into Audy.</li>
	</ol>
	<p class="note">
		Libby's menus change from time to time. If yours look different, look for
		<strong>Timeline</strong> on your Shelf and an <strong>Export</strong> option on that screen.
	</p>

	<h2>Good to know</h2>
	<ul>
		<li>
			The export lists loans, not listening progress, so Audy counts what you <em>borrowed</em>.
			Returning a book early still counts.
		</li>
		<li>
			Book length, narrators and genres aren't in the export. Audy can look them up on Audible if
			you choose to; only each book's title, author, ISBN and publisher are sent.
		</li>
		<li>Your export file itself is read in your browser and never uploaded.</li>
	</ul>
</main>

<style>
	.guide {
		max-width: 40rem;
		margin: 0 auto;
		padding: 3rem 1.25rem 4rem;
		line-height: 1.6;
	}

	h1 {
		margin: 0.5rem 0 1rem;
		font-family: var(--font-display);
		font-size: 2rem;
		color: var(--color-primary-800);
	}

	h2 {
		margin: 2rem 0 0.75rem;
		font-family: var(--font-display);
		font-size: 1.25rem;
		color: var(--color-primary-800);
	}

	p {
		margin: 0 0 1rem;
	}

	.lead {
		font-size: 1.125rem;
	}

	ol,
	ul {
		padding-left: 1.5rem;
		display: grid;
		gap: 0.5rem;
	}

	.note {
		color: var(--color-ink-soft);
	}

	a {
		color: var(--color-primary-700);
	}

	a:focus-visible {
		outline: 3px solid var(--color-focus);
		outline-offset: 2px;
	}
</style>
