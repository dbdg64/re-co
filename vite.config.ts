import adapter from '@sveltejs/adapter-vercel';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    sveltekit({
      adapter: adapter(),
      preprocess: vitePreprocess(),
      alias: { '#lib': 'src/lib' }
    })
  ],
  server: {
    host: true,
    watch: { ignored: ['**/local-pg/**'] }
  },
  css: {
    lightningcss: {
      targets: { chrome: 120 << 16, edge: 120 << 16, firefox: 120 << 16, safari: 17 << 16 }
    }
  }
});
