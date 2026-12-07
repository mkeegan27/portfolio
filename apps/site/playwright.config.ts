import { defineConfig, devices } from '@playwright/test';

// Not 4321, so a running `astro dev` can't stand in for the production build.
const port = 4322;

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: `http://localhost:${String(port)}` },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Real scrollbars take up width, as on Windows, so tests can catch layout that jumps when one appears.
        launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] },
      },
    },
    { name: 'firefox', use: devices['Desktop Firefox'] },
    { name: 'webkit', use: devices['Desktop Safari'] },
    { name: 'mobile', use: devices['Pixel 7'] },
  ],
  // Tests run against the production build, so run `pnpm build` first.
  webServer: {
    // --ignore-lock keeps the server in the foreground, where Playwright can manage it, even when
    // Astro thinks an AI agent started it and would otherwise move it to the background.
    command: `pnpm preview --port ${String(port)} --ignore-lock`,
    port,
    reuseExistingServer: !process.env.CI,
  },
});
