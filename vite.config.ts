import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  server: { port: 5173, strictPort: true },
  build: { target: 'es2023' },
  test: { include: ['tests/**/*.test.ts'] },
});
