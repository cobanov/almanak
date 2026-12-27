import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * The product animation on the landing page.
 *
 * The page itself is hand-written HTML with no bundler, so this emits one
 * script and one stylesheet under fixed names that it can point at. It runs
 * after the app build and before build-landing, which copies the rest.
 */
export default defineConfig({
  root: 'landing/stage',
  base: './',
  cacheDir: '../../node_modules/.vite-landing',
  plugins: [react()],
  optimizeDeps: { include: ['react', 'react-dom', 'react-dom/client', 'react/jsx-dev-runtime'] },
  build: {
    target: 'es2022',
    outDir: '../../dist/stage',
    emptyOutDir: true,
    assetsInlineLimit: 0,
    rolldownOptions: {
      input: { hero: resolve(import.meta.dirname, 'landing/stage/main.tsx') },
      output: { entryFileNames: 'hero.js', assetFileNames: '[name][extname]' },
    },
  },
})
