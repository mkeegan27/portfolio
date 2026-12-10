import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { themeStorageKey, themes } from '../src/lib/themes';

// Every page in the build, so a new page is covered without touching this file. Themes come from
// the same list the header swatches use.
const dist = join(import.meta.dirname, '../dist');
if (!existsSync(dist)) throw new Error('No build to test. Run `pnpm build` first.');

const pages = readdirSync(dist, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.html'))
  .map((file) => {
    const name = file.replace(/\.html$/, '');
    // Any unknown URL serves the 404 page.
    if (name === '404') return { path: '/no-such-page', name };
    return { path: name === 'index' ? '/' : `/${name}`, name: name === 'index' ? 'home' : name };
  })
  .sort((a, b) => a.path.localeCompare(b.path));

// Screenshots differ between operating systems, so the baselines come from the Playwright Docker
// image that CI uses. Elsewhere these tests still run axe and skip the comparison.
const compareScreenshots = process.env.SCREENSHOTS === 'on';

async function saveTheme(page: Page, theme: string) {
  await page.addInitScript(
    ([key, value]) => {
      localStorage.setItem(key, value);
    },
    [themeStorageKey, theme] as const,
  );
}

// The build number, commit, JS weight and build date change with every build. Pinning their text
// keeps them in the screenshot, so a layout change around them still shows up.
async function pinBuildFacts(page: Page) {
  const footer = page.getByRole('list', { name: 'This build' });
  const colophon = page
    .getByRole('main')
    .locator('section', { has: page.getByRole('heading', { name: 'This build' }) })
    .locator('dl');
  for (const facts of [footer, colophon]) {
    if ((await facts.count()) === 0) continue;
    await facts.evaluate((element) => {
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        node.textContent = (node.textContent ?? '')
          .replace(/\b[0-9a-f]{7}\b/g, '0000000')
          .replace(/\d+(\.\d+)?/g, (number) => number.replace(/\d/g, '0'));
      }
      for (const time of element.querySelectorAll('time')) time.textContent = 'January 1, 2027';
    });
  }
}

async function check(page: Page, screenshot: string[], { forcedColors = false } = {}) {
  const axe = new AxeBuilder({ page });
  // In forced colors the OS picks every color, but Chromium still reports the theme's own text
  // color as -webkit-text-fill-color, and axe checks that. Ink's light text then "fails" against
  // the forced white background, though the page paints black text. The screenshot covers it.
  if (forcedColors) axe.disableRules(['color-contrast']);
  const { violations } = await axe.analyze();
  expect(violations).toEqual([]);
  if (!compareScreenshots) return;
  await pinBuildFacts(page);
  await expect(page).toHaveScreenshot(screenshot, { fullPage: true, animations: 'disabled' });
}

// Themes like Ink and Paper set a fixed `color-scheme`, so the OS setting doesn't change them.
async function fixedScheme(page: Page) {
  const scheme = await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
  return scheme === 'light' || scheme === 'dark' ? scheme : undefined;
}

for (const { path, name } of pages) {
  test.describe(path, () => {
    for (const theme of themes) {
      for (const colorScheme of ['light', 'dark'] as const) {
        test(`looks right and has no axe violations in ${theme}, ${colorScheme} mode`, async ({
          page,
        }) => {
          await page.emulateMedia({ colorScheme });
          await saveTheme(page, theme);
          await page.goto(path);
          const fixed = await fixedScheme(page);
          test.skip(fixed !== undefined && fixed !== colorScheme, `${theme} ignores the OS scheme`);
          await check(page, [name, `${theme}-${colorScheme}.png`]);
        });
      }

      test(`looks right and has no axe violations in ${theme}, forced colors`, async ({ page }) => {
        await page.emulateMedia({ forcedColors: 'active' });
        await saveTheme(page, theme);
        await page.goto(path);
        await check(page, [name, `${theme}-forced-colors.png`], { forcedColors: true });
      });
    }
  });
}
