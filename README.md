# Audy
Produces summaries of your Libby usage (track audio books and e-books)

Your Libby export is read in your browser and never uploaded anywhere.

To fill in what Libby exports leave out (book length, narrators, genres), Audy can look
books up on Audible's public catalog. Only each book's title, author, ISBN and publisher
are sent, from your own computer through Audy's local server. Audy searches Audible's US
store first, then the UK and Australian stores.

For a book Audible doesn't match, you can paste its Audible link or type the details in
yourself. Those details are saved in your browser's local storage, so you don't have to
enter them again on your next visit. Nothing else is saved.

## Getting started

Requires Node.js 24 or newer.

```sh
npm install
npm run dev
```

Then open the URL Vite prints (usually http://localhost:5173).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Build the app into `build/` (run it with `node build`) |
| `npm run preview` | Serve the production build |
| `npm run check` | Type check (svelte-check) |
| `npm test` | Run tests (Node's built-in test runner) |

## Status

Early development. See [docs/standalone-wrap-plan.md](docs/standalone-wrap-plan.md) for the plan and milestones.
