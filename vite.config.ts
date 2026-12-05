import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

// Vercel and local dev serve at '/'. VITE_BASE is only needed for subpath hosts.
export default defineConfig({
  base: process.env.VITE_BASE || '/',
  plugins: [svelte()],
  build: { cssMinify: 'esbuild' },
  server: { host: true }
});
