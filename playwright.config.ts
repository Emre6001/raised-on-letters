import { defineConfig, devices } from '@playwright/test';

// On CI, Playwright's own browsers. Locally, the installed Chrome, so nothing has to be downloaded.
// WebKit (Safari's engine) runs on CI, or locally with WEBKIT=1 after `npx playwright install webkit`.
const chrome = process.env.CI ? {} : { channel: 'chrome' };
const withWebkit = !!process.env.CI || !!process.env.WEBKIT;

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  workers: process.env.CI ? 2 : 3,
  timeout: 60_000,
  use: { baseURL: 'http://localhost:5173/' },
  webServer: {
    command: 'npx vite --port 5173 --strictPort',
    url: 'http://localhost:5173/',
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], ...chrome, viewport: { width: 1280, height: 760 } },
    },
    {
      name: 'phone',
      use: { ...devices['Pixel 7'], ...chrome, viewport: { width: 375, height: 812 } },
    },
    ...(withWebkit
      ? [
          {
            name: 'webkit',
            use: { ...devices['Desktop Safari'], viewport: { width: 1280, height: 760 } },
          },
        ]
      : []),
  ],
});
