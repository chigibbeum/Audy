import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		sveltekit({
			// Node output: pages run in the browser; a small server route looks up
			// audiobook metadata on Audible, which blocks direct browser requests.
			adapter: adapter()
		})
	],
	// Honor a tooling-assigned port; vite ignores the PORT env variable on its own.
	server: process.env.PORT ? { port: Number(process.env.PORT) } : undefined
});
