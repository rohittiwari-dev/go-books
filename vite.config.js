import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// The Go Playground's play.golang.org/compile endpoint allows cross-origin requests, so the app calls it
// directly. /play-api/* is a fallback proxy to https://play.golang.org/* — here for `npm run dev`, and in
// netlify.toml for deployed builds (a Netlify redirect with status 200).
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  // Relative paths, so dist/ works from any sub-folder (and the manifest, icons and sw.js resolve next to index.html).
  base: './',
  build: { outDir: 'dist' },
  server: {
    proxy: {
      '/play-api': { target: 'https://play.golang.org', changeOrigin: true, rewrite: (p) => p.replace(/^\/play-api/, '') },
    },
  },
});
