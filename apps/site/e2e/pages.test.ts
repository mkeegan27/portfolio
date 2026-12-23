import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { themeStorageKey, themes } from '../src/lib/themes';

// Looks and axe in every theme are in themes.test.ts.
const pages: { path: string; heading: string; nav?: string }[] = [
  { path: '/', heading: 'Mike Keegan', nav: 'Mike Keegan' },
  { path: '/work', heading: 'Work', nav: 'Work' },
  { path: '/work/two-down', heading: '2 Down', nav: 'Work' },
  { path: '/work/sports-parity', heading: 'Sports parity', nav: 'Work' },
  { path: '/craft', heading: 'Craft', nav: 'Craft' },
  { path: '/craft/unblock-button', heading: 'Unblock button', nav: 'Craft' },
  { path: '/craft/dialog-stack', heading: 'Dialog stack', nav: 'Craft' },
  // Play stays out of the nav until it has a game.
  { path: '/play', heading: 'Play' },
  { path: '/colophon', heading: 'Colophon', nav: 'Colophon' },
  // Any unknown URL serves the 404 page, which has no nav link of its own.
  { path: '/no-such-page', heading: 'Page not found' },
];

async function expectNoAxeViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
}

async function saveTheme(page: Page, theme: string) {
  await page.addInitScript(
    ([key, value]) => {
      localStorage.setItem(key, value);
    },
    [themeStorageKey, theme] as const,
  );
}

for (const { path, heading, nav } of pages) {
  test.describe(path, () => {
    test('shows the page heading and marks the right nav link as current', async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
      const navigation = page.getByRole('navigation', { name: 'Main' });
      if (nav === undefined) {
        await expect(navigation.locator('[aria-current]')).toHaveCount(0);
      } else {
        await expect(navigation.getByRole('link', { name: nav })).toHaveAttribute(
          'aria-current',
          'page',
        );
      }
    });

    // 320px is also what a 1280px window has left at 400% zoom.
    test('fits a 320px wide screen without scrolling sideways', async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await page.goto(path);
      // Compared with 320, not the page's own width, because phones widen the page to fit.
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    });

    // Astro drops the space between a word at a line's end and an element on the next line.
    test('keeps the space between words and inline elements', async ({ page }) => {
      await page.goto(path);
      const html = await page.locator('main').innerHTML();
      expect(html.match(/[\w,.;:·]<(code|a|em|strong|time)\b/g) ?? []).toEqual([]);
    });

    test('runs no animations with reduced motion', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(path);
      await expectNoAxeViolations(page);
      expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    });

    test('loads every script and style its content security policy allows', async ({ page }) => {
      await page.addInitScript(() => {
        const blocked: string[] = [];
        Object.assign(window, { blocked });
        document.addEventListener('securitypolicyviolation', (event) => {
          blocked.push(`${event.effectiveDirective} ${event.blockedURI}`);
        });
      });
      await page.goto(path);
      await expect(page.locator('meta[http-equiv="content-security-policy"]')).toHaveCount(1);
      // Theme swatches run the page's own script, so switching one exercises it under the policy.
      await saveTheme(page, 'ink');
      await page.reload();
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'ink');
      expect(
        await page.evaluate(() => (window as unknown as { blocked: string[] }).blocked),
      ).toEqual([]);
    });
  });
}

test('applies a saved theme before the page renders', async ({ page }) => {
  await saveTheme(page, 'paper');
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'paper');
});

test('switches theme from the header swatches and remembers it', async ({ page }) => {
  await page.goto('/');
  const theme = page.getByRole('group', { name: 'Theme' });
  await theme.getByRole('button', { name: 'Paper' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'paper');
  await expect(theme.getByRole('button', { name: 'Paper' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await page.goto('/work');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'paper');
  await page.getByRole('group', { name: 'Theme' }).getByRole('button', { name: 'Default' }).click();
  await expect(page.locator('html')).not.toHaveAttribute('data-theme');
});

test('shows the measured JS weight in the footer', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('list', { name: 'This build' })).toContainText(/js \d+\.\d kB/);
});

test('ignores a saved theme that does not exist', async ({ page }) => {
  await saveTheme(page, 'not-a-theme');
  await page.goto('/');
  await expect(page.locator('html')).not.toHaveAttribute('data-theme');
});

test('shows the contact links on every page', async ({ page }) => {
  for (const { path } of pages) {
    await page.goto(path);
    const contact = page.getByRole('list', { name: 'Contact' });
    await expect(contact.getByRole('link', { name: 'hi@mikekeegan.com' })).toHaveAttribute(
      'href',
      'mailto:hi@mikekeegan.com',
    );
    await expect(contact.getByRole('link', { name: 'GitHub' })).toHaveAttribute(
      'href',
      'https://github.com/mkeegan27',
    );
    await expect(contact.getByRole('link', { name: 'LinkedIn' })).toHaveAttribute(
      'href',
      'https://www.linkedin.com/in/michaelekeegan/',
    );
  }
});

test('links the colophon to the commit it was built from', async ({ page }) => {
  await page.goto('/colophon');
  const commit = page.getByRole('main').getByRole('link', { name: /^[0-9a-f]{7}$/ });
  await expect(commit).toHaveAttribute(
    'href',
    /^https:\/\/github\.com\/mkeegan27\/portfolio\/commit\/[0-9a-f]{40}$/,
  );
});

test('links a written case study to its page, and the page to the project', async ({ page }) => {
  await page.goto('/work');
  await expect(page.getByRole('link', { name: 'parity.mikekeegan.com' })).toHaveAttribute(
    'href',
    'https://parity.mikekeegan.com',
  );
  await page.getByRole('link', { name: 'Sports parity' }).click();
  await expect(page).toHaveURL(/\/work\/sports-parity$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Sports parity' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open the app' })).toHaveAttribute(
    'href',
    'https://parity.mikekeegan.com',
  );
  await expect(page.getByRole('link', { name: 'Code', exact: true })).toHaveAttribute(
    'href',
    'https://github.com/mkeegan27/sports-parity',
  );
});

test('links the 2 Down case study to the game and its code', async ({ page }) => {
  await page.goto('/work');
  await page.getByRole('main').getByRole('link', { name: '2 Down', exact: true }).click();
  await expect(page).toHaveURL(/\/work\/two-down$/);
  await expect(page.getByRole('link', { name: 'Open the app' })).toHaveAttribute(
    'href',
    'https://2down.mikekeegan.com',
  );
  await expect(page.getByRole('link', { name: 'Code', exact: true })).toHaveAttribute(
    'href',
    'https://github.com/mkeegan27/two-down',
  );
});

test('shows what a case study looks like before the reader opens the project', async ({ page }) => {
  await page.goto('/work/sports-parity');
  const screenshot = page.getByRole('img', { name: /circle of parity/i });
  await expect(screenshot).toBeVisible();
  expect(await screenshot.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
});

test('offers a "see all" link only once a list has a second entry', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'All projects' })).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'All components' })).toHaveCount(1);
});

test('lists Work and Craft the same way on the home page', async ({ page }) => {
  await page.goto('/');
  for (const [section, entry] of [
    ['Work', 'Sports parity'],
    ['Craft', 'Unblock button'],
  ] as const) {
    const list = page
      .locator('section', { has: page.getByRole('heading', { level: 2, name: section }) })
      .getByRole('list');
    await expect(list.getByRole('link', { name: entry })).toBeVisible();
  }
});

test('ships its CSS inside each page, so the first frame is already styled', async ({ page }) => {
  for (const { path } of pages) {
    await page.goto(path);
    await expect(page.locator('link[rel="stylesheet"]')).toHaveCount(0);
    await expect(page.locator('head style')).not.toHaveCount(0);
  }
});

test('gives every indexable page a share card with an image that loads', async ({
  page,
  request,
}) => {
  for (const { path } of pages.filter(({ heading }) => heading !== 'Page not found')) {
    await page.goto(path);
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(canonical).toBe(new URL(path, 'https://mikekeegan.com').href);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
      'content',
      canonical ?? '',
    );
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
      'content',
      'summary_large_image',
    );
    const image = await page.locator('meta[property="og:image"]').getAttribute('content');
    const response = await request.get(new URL(image ?? '').pathname);
    expect(response.headers()['content-type']).toBe('image/png');
  }
});

test('keeps the 404 page out of search and share cards', async ({ page }) => {
  await page.goto('/no-such-page');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  await expect(page.locator('meta[property="og:image"]')).toHaveCount(0);
});

test('lists every indexable page in the sitemap, which robots.txt points to', async ({
  request,
}) => {
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toContain('Sitemap: https://mikekeegan.com/sitemap.xml');
  const sitemap = await (await request.get('/sitemap.xml')).text();
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url);
  expect(urls).toEqual(
    pages
      .filter(({ heading }) => heading !== 'Page not found')
      .map(({ path }) => new URL(path, 'https://mikekeegan.com').href)
      .sort(),
  );
});

// Layout presets only apply where the label sits beside the content, which needs a wide screen.
test.describe('layout presets', () => {
  test.beforeEach(({ page }) => {
    test.skip((page.viewportSize()?.width ?? 0) < 768, 'Sections stack on narrow screens.');
  });

  async function sectionBoxes(page: Page) {
    const section = page.locator('.section').nth(1);
    const label = await section.locator('.section-label').boundingBox();
    const body = await section.locator('.section-body').boundingBox();
    if (!label || !body) throw new Error('The section has no label or body to measure.');
    return { label, body };
  }

  test('sets each section label beside its content in the default theme', async ({ page }) => {
    await page.goto('/');
    const { label, body } = await sectionBoxes(page);
    expect(label.x + label.width).toBeLessThanOrEqual(body.x);
    expect(label.height).toBeLessThan(label.width);
  });

  test('centers each section label above its content in the paper theme', async ({ page }) => {
    await saveTheme(page, 'paper');
    await page.goto('/');
    const { label, body } = await sectionBoxes(page);
    expect(label.y + label.height).toBeLessThanOrEqual(body.y);
    const viewport = page.viewportSize()?.width ?? 0;
    expect(Math.abs(label.x + label.width / 2 - viewport / 2)).toBeLessThan(2);
  });

  test('puts each section label in a right-hand margin in the ink theme', async ({ page }) => {
    await saveTheme(page, 'ink');
    await page.goto('/');
    const { label, body } = await sectionBoxes(page);
    expect(body.x + body.width).toBeLessThanOrEqual(label.x);
  });

  test('runs each section label up the edge in the signal theme', async ({ page }) => {
    await saveTheme(page, 'signal');
    await page.goto('/');
    const { label, body } = await sectionBoxes(page);
    expect(label.x + label.width).toBeLessThan(body.x);
    expect(label.height).toBeGreaterThan(label.width);
  });
});

test('names a theme swatch when it is hovered or focused', async ({ page }) => {
  await page.goto('/');
  const group = page.getByRole('group', { name: 'Theme' });
  const paper = group.getByRole('button', { name: 'Paper' });
  const readout = group.locator('.theme-readout');
  await expect(readout).toHaveText('Default');
  await paper.hover();
  await expect(readout).toHaveText('Paper');
  await page.mouse.move(0, 0);
  await expect(readout).toHaveText('Default');
  await paper.focus();
  await expect(readout).toHaveText('Paper');
});

test('keeps the theme swatches in place whichever theme is on', async ({ page }) => {
  await page.goto('/');
  const group = page.getByRole('group', { name: 'Theme' });
  const before = await group.boundingBox();
  for (const theme of themes) {
    const swatch = group.getByRole('button', { name: new RegExp(`^${theme}$`, 'i') });
    await swatch.click();
    await expect(swatch).toHaveAttribute('aria-pressed', 'true');
    expect(await group.boundingBox()).toEqual(before);
  }
});
