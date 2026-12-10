import { defineConfig, devices } from '@playwright/test';

// Not 4321, so a running `astro dev` can't stand in for the production build.
const port = 4322;

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: `http://localhost:${String(port)}` },
  // `{arg}` is the page and theme, so a baseline's path says what it shows.
  snapshotPathTemplate: '{testDir}/screenshots/{projectName}/{arg}{ext}',
  projects: [
    // Behavior, in every engine.
    { name: 'chromium', use: devices['Desktop Chrome'], testIgnore: 'themes.test.ts' },
    { name: 'firefox', use: devices['Desktop Firefox'], testIgnore: 'themes.test.ts' },
    { name: 'webkit', use: devices['Desktop Safari'], testIgnore: 'themes.test.ts' },
    { name: 'mobile', use: devices['Pixel 7'], testIgnore: 'themes.test.ts' },
    // Every page in every theme, for looks and axe. Chromium only: it's the one engine that
    // emulates forced colors, and one engine is enough to catch a theme breaking the layout.
    { name: 'themes-desktop', use: devices['Desktop Chrome'], testMatch: 'themes.test.ts' },
    { name: 'themes-mobile', use: devices['Pixel 7'], testMatch: 'themes.test.ts' },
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
