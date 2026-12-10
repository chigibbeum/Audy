# Audy

Year-end summaries of your Libby listening. Drop in your Libby timeline export and Audy makes
shareable slides of your year: top authors, genres and narrators, your longest and shortest
books, and your busiest and quietest months.

Audy runs on your own computer. Your export is read in your browser and never uploaded.

<p>
  <img src="docs/images/slide-top-authors.png" alt="Story slide: your top authors, with five cover tiles and a ranked list" width="200">
  <img src="docs/images/slide-longest-shortest.png" alt="Story slide: your longest and shortest books, with covers and lengths" width="200">
  <img src="docs/images/slide-busiest-month.png" alt="Story slide: your busiest month, with a bar chart of books per month" width="200">
</p>

The screenshots use made-up books.

## Slides

| Slide | Needs |
|---|---|
| Top 5 authors | Your export |
| Top 5 genres | Book lookup, or details you enter |
| Top 5 narrators | Book lookup, or details you enter |
| Longest and shortest book | Book lookup, or details you enter; at least two books with a length |
| Busiest month | Your export |
| Quietest month | Your export; at least two finished months with books |

Each slide downloads as a PNG in story size (1080 × 1920) or square (1080 × 1080). A slide Audy
can't fill is left out, with the reason shown under the slides.

A few counting rules:

- Audy counts books **borrowed** in the year, not books finished: the export lists loans, not
  listening progress. A book borrowed twice counts once.
- The current month isn't finished, so it can't be your quietest month. Its bar is marked "so far".
- Genres are Audible's top-level categories, such as "Science Fiction & Fantasy".

## Getting started

You need [Node.js](https://nodejs.org/) 24 or newer and git.

```sh
git clone https://github.com/chigibbeum/Audy.git
cd Audy
npm install
npm run dev
```

Open the address it prints (usually http://localhost:5173).

### Export your Libby timeline

1. In the Libby app or at [libbyapp.com](https://libbyapp.com), open **Shelf**, then **Timeline**.
2. Open the **Actions** menu and choose **Export Timeline**.
3. Choose **Data** (a JSON file) and save it.
4. Drop the file into Audy.

A spreadsheet (CSV) export also works, but it doesn't say which loans were audiobooks, so the
genre, narrator and length slides stay empty. Libby's menus change from time to time; Audy's
"How to export your timeline from Libby" page has the current steps.

### Fill in length, narrators and genres

Libby exports leave these out. Click **Look up book details** and Audy searches Audible's
catalog for your audiobooks from the chosen year. For a book it can't match, you can paste the
book's Audible link or type the details in yourself.

## Privacy

- **Your export** is read in your browser. It is never uploaded or saved.
- **Book lookup is opt-in.** When you click it, each audiobook's title, author, ISBN and publisher
  go from your computer, through Audy's local server, to Audible. An Audible link you paste sends
  only the book's ASIN. Nothing else from your export leaves your device.
- **Details you enter yourself** are saved in your browser's local storage, so you don't have to
  type them again next time. Remove them per book with **Remove**, or by clearing this site's
  data in your browser.
- No accounts, analytics or cookies.

## Limits

- **Audible's catalog API isn't official or documented.** Audy uses a public endpoint that isn't
  meant for other apps; it may change or stop working without notice. When it's unavailable, the
  author and month slides still work, and you can enter details by hand.
- Audy searches Audible's US store, then the UK and Australian stores. Books sold only elsewhere
  won't match.
- Libby's export format isn't documented either. Audy is tested against recent exports.
- Slide text is English only.

## Troubleshooting

| Problem | Try |
|---|---|
| "This doesn't look like a Libby timeline export" | Export again and choose **Data** (JSON). Check you picked the timeline file, not another download. |
| The lookup says Audible is unavailable | Check your internet connection and try again later. The rest of the wrap still works. |
| Download all saved only one image | Your browser blocked multiple downloads. Allow them for this site and try again. |
| A cover is blank on a slide | Libby or Audible didn't send the image. The tile shows the book's cover color and initials instead. |
| `npm install` fails | Check that `node --version` is 24 or newer. |

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Build the app for Vercel into `.vercel/output/` (deploys build it on Vercel; on Windows the local build needs Developer Mode for symlinks) |
| `npm run preview` | Serve the production build |
| `npm run check` | Type check (svelte-check) |
| `npm test` | Run tests (Node's built-in test runner) |

Built with SvelteKit and Svelte 5. Slides are rendered with html2canvas. Fonts are Merriweather
and Inter, bundled under the SIL Open Font License.

## License

[MIT](LICENSE)

Audy isn't affiliated with, endorsed by or sponsored by Libby, OverDrive, Audible or Amazon.
Their names are used only to describe what Audy works with. Book covers belong to their
publishers.
