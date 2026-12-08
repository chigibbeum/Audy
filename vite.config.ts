import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		sveltekit({
			// Fully static output: everything runs in the browser, so the build can be
			// served from any static host (or just `npm run dev` locally).
			adapter: adapter()
		})
	],
	// Honor a tooling-assigned port; vite ignores the PORT env variable on its own.
	server: process.env.PORT ? { port: Number(process.env.PORT) } : undefined
});
