import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

const dev = process.env.NODE_ENV !== 'production';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),
	kit: {
		adapter: adapter({
			pages: '../server/priv/static/app',
			assets: '../server/priv/static/app',
			fallback: 'index.html',
			precompress: true
		}),
		paths: {
			base: dev ? '' : '/app'
		}
	}
};

export default config;
