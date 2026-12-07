import { defineConfig, devices } from '@playwright/test';

// Browses a deployed copy of the site, which the local e2e tests can't stand in for: Cloudflare
// sets its own cache headers and injects its analytics script. Run it with LIVE_URL set.
const baseURL = process.env.LIVE_URL;
if (!baseURL) throw new Error('Set LIVE_URL to the deployed site, such as https://mikekeegan.com');

export default defineConfig({
  testDir: 'e2e-live',
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? 'github' : 'list',
  // A fresh deploy can take a few seconds to reach every Cloudflare location.
  retries: process.env.CI ? 2 : 0,
  use: { baseURL },
  projects: [{ name: 'chromium', use: devices['Desktop Chrome'] }],
});
