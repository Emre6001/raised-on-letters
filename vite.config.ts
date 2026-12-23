import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  // Browser tests start their own server, so they never see an old copy of a file.
  cacheDir: process.env.E2E ? 'node_modules/.vite-e2e' : 'node_modules/.vite',
  server: { port: 5173, strictPort: true },
  build: { target: 'es2023' },
  test: { include: ['tests/**/*.test.ts'] },
});
