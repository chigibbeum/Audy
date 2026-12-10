import adapter from '@sveltejs/adapter-vercel';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		sveltekit({
			// Vercel output: pages are static files run in the browser; a small
			// serverless function looks up audiobook metadata on Audible, which
			// blocks direct browser requests.
			adapter: adapter()
		})
	],
	// Honor a tooling-assigned port; vite ignores the PORT env variable on its own.
	server: process.env.PORT ? { port: Number(process.env.PORT) } : undefined
});
