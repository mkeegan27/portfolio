import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { themeStorageKey, themes } from '../src/lib/themes';

// One page of each kind: lists, a long read, live demos, and facts.
const pages = ['/', '/work/sports-parity', '/craft/unblock-button', '/colophon'];

const slider = (page: Page) => page.getByRole('slider', { name: 'Blend between themes' });
const html = (page: Page) => page.locator('html');

/** Loads the blending script the way a visitor does, by reaching for the slider. */
async function reach(page: Page) {
  const script = page.waitForResponse(/theme-blend/);
  await slider(page).focus();
  await script;
}

async function moveTo(page: Page, position: number) {
  await slider(page).fill(String(position));
  await expect(html(page)).toHaveAttribute(
    Number.isInteger(position) ? 'data-theme' : 'data-theme-blend',
    /.*/,
  );
}

async function savePosition(page: Page, saved: string) {
  await page.addInitScript(
    ([key, value]) => {
      localStorage.setItem(key, value);
    },
    [themeStorageKey, saved] as const,
  );
}

test('blends the two nearest themes while the thumb is dragged', async ({ page }) => {
  await page.goto('/');
  const theme = page.getByRole('group', { name: 'Theme' });
  const from = await theme.getByRole('button', { name: 'Default' }).boundingBox();
  const to = await theme.getByRole('button', { name: 'Signal' }).boundingBox();
  if (!from || !to) throw new Error('The swatches have no place on the page.');
  const y = from.y + from.height / 2;
  const center = (box: { x: number; width: number }) => box.x + box.width / 2;

  await page.mouse.move(center(from), y);
  await page.mouse.down();
  await page.mouse.move((center(from) + center(to)) / 2, y, { steps: 5 });
  // WebKit rounds the pointer to whole pixels, so halfway can be a percent off.
  await expect(slider(page)).toHaveAttribute('aria-valuetext', /^(49|50|51)% Signal, /);
  await expect(theme.getByText(/^Signal (49|50|51) \/ Default/)).toBeVisible();
  await expect(theme.locator('[aria-pressed="true"]')).toHaveCount(0);

  // Close enough to a theme lands on it.
  await page.mouse.move(center(to) + 2, y, { steps: 5 });
  await page.mouse.up();
  await expect(html(page)).toHaveAttribute('data-theme', 'signal');
  await expect(html(page)).not.toHaveAttribute('data-theme-blend');
  await expect(theme.getByRole('button', { name: 'Signal' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('holds the page still while a finger slides the theme', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'Needs a touch screen.');
  await page.goto('/');
  const swatch = (name: string) =>
    page.getByRole('group', { name: 'Theme' }).getByRole('button', { name }).boundingBox();
  const from = await swatch('Default');
  const to = await swatch('Signal');
  if (!from || !to) throw new Error('The swatches have no place on the page.');
  const start = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
  const scrolled = () => page.evaluate(() => scrollY);

  // Playwright can tap but not swipe, so this goes through Chromium's own input.
  const client = await page.context().newCDPSession(page);
  const swipe = async (x: number, y: number) => {
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
    for (let step = 1; step <= 10; step++) {
      const point = { x: start.x + (x * step) / 10, y: start.y + (y * step) / 10 };
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] });
    }
  };
  const lift = () => client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });

  // Straight up isn't a slide or a tap, so it leaves the theme alone.
  await swipe(0, -60);
  await lift();
  await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Default');

  // A thumb drifts up as it slides.
  await swipe((to.x - from.x) / 2, -60);
  await expect(slider(page)).toHaveAttribute('aria-valuetext', /^(49|50|51)% Signal, /);
  expect(await scrolled()).toBe(0);
  await lift();
  await expect(slider(page)).toHaveAttribute('aria-valuetext', /^(49|50|51)% Signal, /);
  expect(await scrolled()).toBe(0);
});

test('moves with the keyboard, by steps and by themes', async ({ page }) => {
  await page.goto('/');
  await reach(page);
  await page.keyboard.press('ArrowRight');
  await expect(slider(page)).toHaveAttribute('aria-valuetext', '95% Default, 5% Ink');
  await page.keyboard.press('PageDown');
  await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Default');
  await page.keyboard.press('Home');
  await expect(html(page)).toHaveAttribute('data-theme', 'paper');
  await page.keyboard.press('End');
  await expect(html(page)).toHaveAttribute('data-theme', 'ink');
});

test('remembers a mix on the next page', async ({ page }) => {
  await page.goto('/');
  await reach(page);
  await moveTo(page, 1.4);
  await page.goto('/work');
  await expect(slider(page)).toHaveAttribute('aria-valuetext', '60% Signal, 40% Default');
  await expect(html(page)).toHaveAttribute('data-theme-blend');
  await expect(page.getByRole('main')).toBeVisible();
});

test('shows the nearest theme when the blending script cannot load', async ({ page }) => {
  await page.route(/theme-blend/, (route) => route.abort());
  await savePosition(page, 'signal/default/0.4');
  await page.goto('/');
  await expect(html(page)).toHaveAttribute('data-theme', 'signal');
  await expect(page.getByRole('main')).toBeVisible();
  await page.getByRole('group', { name: 'Theme' }).getByRole('button', { name: 'Ink' }).click();
  await expect(html(page)).toHaveAttribute('data-theme', 'ink');
});

test('jumps straight to a theme with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await reach(page);
  await page.keyboard.press('Home');
  expect(await slider(page).inputValue()).toBe('0');
});

test('splits the page between light and dark without a second copy for assistive technology', async ({
  page,
}) => {
  await savePosition(page, 'default/ink/0.5');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/craft/unblock-button');
  const copy = page.frameLocator('.theme-twin');
  await expect(copy.locator('h1')).toBeAttached();
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(page.locator('.theme-twin')).toHaveAttribute('aria-hidden', 'true');

  const background = (target: typeof copy | Page) =>
    target.locator('body').evaluate((body) => getComputedStyle(body).backgroundColor);
  expect(await background(copy)).not.toBe(await background(page));

  // The pointer and keyboard reach the real page, and the copy keeps up.
  const name = page.getByLabel('Full name').first();
  await name.click();
  await page.keyboard.type('Ada');
  await expect(name).toHaveValue('Ada');
  await expect(copy.getByLabel('Full name').first()).toHaveValue('Ada');
});

test('never flashes the light theme on the first move away from a dark one', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  // Default is dark here and Signal is light, so the page has to be split from the first frame on.
  await page.evaluate(() => {
    const seen = { blended: 0, uncovered: 0 };
    Object.assign(window, { seen });
    const look = () => {
      if (document.documentElement.dataset.themeBlend !== undefined) {
        seen.blended++;
        const copy = document.querySelector<HTMLIFrameElement>('.theme-twin')?.contentDocument;
        const pending = Array.from(copy?.fonts ?? []).some(({ status }) => status === 'loading');
        const complete = copy?.querySelector('h1') && !pending;
        if (!complete) seen.uncovered++;
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.getByRole('group', { name: 'Theme' }).getByRole('button', { name: 'Signal' }).click();
  await expect(html(page)).toHaveAttribute('data-theme', 'signal');
  await expect(html(page)).not.toHaveAttribute('data-theme-blend');
  const seen = await page.evaluate(
    () => (window as unknown as { seen: { blended: number; uncovered: number } }).seen,
  );
  expect(seen.blended).toBeGreaterThan(0);
  expect(seen.uncovered).toBe(0);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`keeps every swatch its own color on both sides of the split, ${colorScheme} mode`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await savePosition(page, colorScheme === 'dark' ? 'signal/default/0.5' : 'default/ink/0.5');
    await page.goto('/');
    const copy = page.frameLocator('.theme-twin');
    await expect(copy.locator('h1')).toBeAttached();
    const colors = (target: typeof copy | Page) =>
      target
        .locator('.swatch')
        .evaluateAll((all) => all.map((swatch) => getComputedStyle(swatch).backgroundColor));
    expect(await colors(copy)).toEqual(await colors(page));
  });
}

test('blends the rest of a long page once the slider stops', async ({ page }) => {
  await page.goto('/work/sports-parity');
  await reach(page);
  await moveTo(page, 0.5);
  const lastParagraph = page.getByRole('main').locator('p').last();
  await expect(lastParagraph.locator('[data-blend-word]').first()).toBeAttached();
});

for (const path of pages) {
  test.describe(path, () => {
    test('leaves the page as it was after a trip along the slider', async ({ page }) => {
      await page.goto(path);
      const main = page.getByRole('main');
      const before = await main.innerHTML();
      await reach(page);
      for (const position of [2.5, 1.5, 0.5]) await moveTo(page, position);
      await slider(page).fill('2');
      await expect(html(page)).not.toHaveAttribute('data-theme-blend');
      expect(await main.innerHTML()).toBe(before);
    });

    test('never runs a section label over text or widens the page', async ({ page }) => {
      await page.goto(path);
      await reach(page);
      const problems = await slider(page).evaluate(async (input: HTMLInputElement) => {
        const found: string[] = [];
        const overlap = (a: DOMRect, b: DOMRect) =>
          Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
        for (let position = 0; position <= 300; position += 4) {
          input.value = String(position / 100);
          input.dispatchEvent(new Event('input'));
          await new Promise(requestAnimationFrame);
          for (const section of document.querySelectorAll('main > .section')) {
            const label = section.querySelector('.section-label')?.getBoundingClientRect();
            const texts = section.querySelectorAll('.section-body [data-blend-word]');
            if (!label) continue;
            for (const text of texts) {
              if (overlap(label, text.getBoundingClientRect())) {
                found.push(`${input.value}: label over "${text.textContent}"`);
              }
            }
          }
          const [contact, facts] = ['.contact', '.build-facts'].map((list) =>
            Array.from(document.querySelectorAll(`${list} [data-blend-word]`), (word) =>
              word.getBoundingClientRect(),
            ),
          );
          if (contact?.some((a) => facts?.some((b) => overlap(a, b)))) {
            found.push(`${input.value}: footer lists overlap`);
          }
          const { scrollWidth, clientWidth } = document.documentElement;
          if (scrollWidth > clientWidth) found.push(`${input.value}: scrolls sideways`);
        }
        return found;
      });
      expect(problems).toEqual([]);
    });

    test('has no axe or security policy violations between themes', async ({ page }) => {
      await page.addInitScript(() => {
        const blocked: string[] = [];
        Object.assign(window, { blocked });
        document.addEventListener('securitypolicyviolation', (event) => {
          blocked.push(`${event.effectiveDirective} ${event.blockedURI}`);
        });
      });
      await page.goto(path);
      await reach(page);
      for (let position = 0.5; position < themes.length - 1; position++) {
        await moveTo(page, position);
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations, `at ${String(position)}`).toEqual([]);
      }
      expect(
        await page.evaluate(() => (window as unknown as { blocked: string[] }).blocked),
      ).toEqual([]);
    });
  });
}
