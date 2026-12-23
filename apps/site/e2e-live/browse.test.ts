import { expect, test, type Page } from '@playwright/test';

// The colophon promises a cumulative layout shift under 0.05.
const maxLayoutShift = 0.05;
// Play joins once it has a game, as in the site's nav.
const navLinks = ['Work', 'Craft', 'Colophon', 'Mike Keegan'];

declare global {
  interface Window {
    layoutShift: number;
  }
}

// Layout shift and resource timing reset with each page load, so read them once the page settles.
async function settledPage(page: Page) {
  await page.waitForLoadState('load');
  return page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const assets = performance
      .getEntriesByType('resource')
      .filter((entry): entry is PerformanceResourceTiming => entry.name.includes('/_astro/'));
    return {
      layoutShift: window.layoutShift,
      // A transfer size of 0 means the browser used its cache without asking the server.
      fetchedAssets: assets.filter((entry) => entry.transferSize > 0).map((entry) => entry.name),
    };
  });
}

test('clicking through the nav never shifts the page, refetches assets or logs an error', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    window.layoutShift = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & {
        value: number;
        hadRecentInput: boolean;
      })[]) {
        if (!entry.hadRecentInput) window.layoutShift += entry.value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });

  await page.goto('/');
  const home = await settledPage(page);
  // A page can bring assets of its own (Craft loads its demos' script); only a second fetch is a miss.
  const seen = new Set(home.fetchedAssets);
  expect(home.layoutShift, 'layout shift on the first page').toBeLessThanOrEqual(maxLayoutShift);

  for (const name of navLinks) {
    const link = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name });
    const href = await link.getAttribute('href');
    await link.click();
    await page.waitForURL((url) => url.pathname === href);
    const { layoutShift, fetchedAssets } = await settledPage(page);
    expect(layoutShift, `layout shift after clicking ${name}`).toBeLessThanOrEqual(maxLayoutShift);
    // Hashed assets never change, so a later page should take every one it has seen from the cache.
    const fetchedAgain = fetchedAssets.filter((asset) => seen.has(asset));
    expect(fetchedAgain, `assets fetched again after clicking ${name}`).toEqual([]);
    for (const asset of fetchedAssets) seen.add(asset);
  }

  expect(errors).toEqual([]);
});
