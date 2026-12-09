// Pages run in the browser: no server rendering, each page prerendered as a
// static shell. API routes (src/routes/api) opt out of prerendering.
export const ssr = false;
export const prerender = true;
