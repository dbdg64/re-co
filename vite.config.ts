import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

// GitHub Pages serves the project site under /<repo-name>/. Local dev stays at '/'.
export default defineConfig({
  base: process.env.VITE_BASE || '/',
  plugins: [svelte()],
  build: { cssMinify: 'esbuild' },
  server: { host: true }
});
