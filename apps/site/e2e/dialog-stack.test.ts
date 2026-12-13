import { dialogStackPlaywright } from '@mikekeegan/dialog-stack';
import { expect, test, type Page } from '@playwright/test';

const stackOf = (page: Page) => dialogStackPlaywright(page.locator('dialog-stack'));
const layer = (page: Page, name: string) => page.getByRole('dialog', { name, exact: true });

async function toRole(page: Page, person: string) {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await layer(page, 'Settings').getByRole('button', { name: 'Manage members' }).click();
  await layer(page, 'Members')
    .getByRole('button', { name: `Change role for ${person}` })
    .click();
}

test.describe('dialog stack page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/craft/dialog-stack');
  });

  test('opens layers on top of each other with a trail back', async ({ page }) => {
    const stack = stackOf(page);
    await toRole(page, 'Ada Park');
    expect(await stack.layers()).toEqual(['Settings', 'Members', "Ada's role"]);
    expect(await stack.trail()).toEqual(['Settings', 'Members', "Ada's role"]);
    await expect(page.getByRole('radio', { name: 'Admin' })).toBeFocused();

    await stack.jumpTo('Settings');
    await expect.poll(() => stack.layers()).toEqual(['Settings']);
    await expect(page.getByRole('button', { name: 'Manage members' })).toBeFocused();
  });

  test('Escape closes one layer at a time, then returns to the page', async ({ page }) => {
    const stack = stackOf(page);
    await toRole(page, 'Sam Ortiz');
    await stack.escape();
    await expect.poll(() => stack.layers()).toEqual(['Settings', 'Members']);
    await expect(page.getByRole('button', { name: 'Change role for Sam Ortiz' })).toBeFocused();
    await stack.escape();
    await stack.escape();
    await expect.poll(() => stack.layers()).toEqual([]);
    // By id: the closing layers' trails still name Settings until they finish leaving.
    await expect(page.locator('#open-settings')).toBeFocused();
    await expect(page.locator('html')).not.toHaveAttribute('data-dialog-stack');
  });

  test('the last-admin warning sends you back to Members, on Sam', async ({ page }) => {
    const stack = stackOf(page);
    await toRole(page, 'Ada Park');
    await page.getByRole('radio', { name: 'Viewer' }).check();
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('alertdialog', { name: 'Remove the last admin?' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Keep admin' })).toBeFocused();

    await page.getByRole('button', { name: 'Make someone else admin first' }).click();
    await expect.poll(() => stack.layers()).toEqual(['Settings', 'Members']);
    await expect(page.getByRole('button', { name: 'Change role for Sam Ortiz' })).toBeFocused();
  });

  test('covered layers and the page are out of reach', async ({ page }) => {
    await toRole(page, 'Lee Wu');
    // Tab cycles through the top layer and past its end to the browser's own controls (where
    // focus reads as the body). Firefox and WebKit also stop on the modal host itself on the way
    // round. Focus never reaches a covered layer or the page.
    for (let index = 0; index < 8; index++) {
      await page.keyboard.press('Tab');
      const where = await page.evaluate(() => {
        const active = document.activeElement;
        if (!active || active === document.body) return 'browser';
        if (active.closest('[data-stack-layer][data-depth="0"]')) return 'top layer';
        if (!active.closest('[data-stack-layer]') && active.closest('dialog-stack')) return 'host';
        return `elsewhere: ${active.outerHTML.slice(0, 120)}`;
      });
      expect(where).toMatch(/^(browser|top layer|host)$/);
    }
  });

  test('clicking a receding layer jumps to it, and empty space closes the top', async ({
    page,
  }) => {
    const stack = stackOf(page);
    await toRole(page, 'Lee Wu');
    await expect.poll(() => stack.layers()).toHaveLength(3);
    // Wait for the layers to settle into place before aiming at one.
    await page.waitForTimeout(500);
    const settings = await layer(page, 'Settings').boundingBox();
    if (!settings) throw new Error('Settings is not on screen');
    await page.mouse.click(settings.x + settings.width / 2, settings.y + 8);
    await expect.poll(() => stack.layers()).toEqual(['Settings']);

    await page.mouse.click(8, 8);
    await expect.poll(() => stack.layers()).toEqual([]);
  });

  test("other teams' layers: urgent on top, polite at the back", async ({ page }) => {
    await page.clock.install();
    const stack = stackOf(page);
    await page.getByRole('button', { name: 'Edit address' }).click();
    const street = page.getByRole('textbox', { name: 'Street' });
    await street.click();
    await street.press('End');
    await street.pressSequentially(' Apt 2');

    await page.clock.runFor(3100);
    expect(await stack.layers()).toEqual(['How was checkout?', 'Shipping address']);
    expect(await stack.waiting()).toEqual(['How was checkout?']);
    await expect(street).toBeFocused();

    await page.clock.runFor(3000);
    expect(await stack.layers()).toEqual(['How was checkout?', 'Shipping address', 'Still there?']);
    await expect(page.getByRole('button', { name: 'Stay signed in' })).toBeFocused();

    await page.getByRole('button', { name: 'Stay signed in' }).click();
    await expect(street).toBeFocused();
    await expect(street).toHaveValue('14 Harbour Rd Apt 2');

    await page.getByRole('button', { name: 'Save address' }).click();
    await expect.poll(() => stack.layers()).toEqual(['How was checkout?']);
    await expect(page.getByRole('button', { name: 'Easy' })).toBeFocused();
    await expect(page.locator('#checkout-result')).toHaveText('Address saved.');
  });

  test('layers sit still when one closes', async ({ page }) => {
    await toRole(page, 'Sam Ortiz');
    await page.waitForTimeout(500);
    const before = await layer(page, 'Settings').boundingBox();
    await stackOf(page).escape();
    await stackOf(page).escape();
    await page.waitForTimeout(600);
    const top = await layer(page, 'Settings').boundingBox();
    // Settings moved from two layers back to the front, and nothing scrolled.
    expect(top?.y).toBeGreaterThan(before?.y ?? 0);
    expect(
      await page.evaluate(() => document.querySelector('dialog-stack dialog')?.scrollTop),
    ).toBe(0);
  });

  test('a double-click opens one layer and leaves it open', async ({ page }) => {
    const stack = stackOf(page);
    await page.locator('#open-settings').dblclick();
    await page.waitForTimeout(400);
    expect(await stack.layers()).toEqual(['Settings']);
    // The second click would land on Ada's button in the layer that just opened.
    await layer(page, 'Settings').getByRole('button', { name: 'Manage members' }).dblclick();
    await page.waitForTimeout(400);
    expect(await stack.layers()).toEqual(['Settings', 'Members']);
  });

  test("a receding card's × closes that card and the flow it started", async ({ page }) => {
    const stack = stackOf(page);
    await toRole(page, 'Lee Wu');
    await page.waitForTimeout(500);
    const close = await layer(page, 'Members').locator('[data-part="close"]').boundingBox();
    if (!close) throw new Error('No close button on Members');
    await page.mouse.click(close.x + close.width / 2, close.y + close.height / 2);
    await expect.poll(() => stack.layers()).toEqual(['Settings']);
  });

  test('a waiting card stays put when clicked, and its × lets it go', async ({ page }) => {
    await page.clock.install();
    const stack = stackOf(page);
    await page.getByRole('button', { name: 'Edit address' }).click();
    await page.clock.runFor(3100);
    await page.waitForTimeout(500);
    const survey = page.locator('[data-stack-name="How was checkout?"]');
    const card = await survey.boundingBox();
    if (!card) throw new Error('The survey is not on screen');
    await page.mouse.click(card.x + 40, card.y + 16);
    await page.waitForTimeout(400);
    expect(await stack.layers()).toEqual(['How was checkout?', 'Shipping address']);

    const close = await survey.locator('[data-part="close"]').boundingBox();
    if (!close) throw new Error('No close button on the survey');
    await page.mouse.click(close.x + close.width / 2, close.y + close.height / 2);
    await expect.poll(() => stack.layers()).toEqual(['Shipping address']);
  });

  test('unsaved changes ask before they go', async ({ page }) => {
    const stack = stackOf(page);
    await page.locator('#interrupt').uncheck();
    await page.getByRole('button', { name: 'Edit address' }).click();
    const street = page.getByRole('textbox', { name: 'Street' });
    await street.fill('99 New St');

    await page.mouse.click(8, 8);
    await expect(page.getByRole('alertdialog', { name: 'Discard changes?' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Keep editing' })).toBeFocused();
    await page.getByRole('button', { name: 'Keep editing' }).click();
    await expect(street).toBeFocused();
    await expect(street).toHaveValue('99 New St');

    await stack.escape();
    await page.getByRole('button', { name: 'Discard', exact: true }).click();
    await expect.poll(() => stack.layers()).toEqual([]);
    await expect(page.locator('#address-line')).toHaveText(
      'R. Silva, 14 Harbour Rd, Portland, 04101',
    );
    await page.getByRole('button', { name: 'Edit address' }).click();
    await expect(street).toHaveValue('14 Harbour Rd');
  });

  test.describe('Back', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/craft');
      await page.goto('/craft/dialog-stack');
    });

    test('closes one layer at a time, then leaves the page', async ({ page }) => {
      const stack = stackOf(page);
      await toRole(page, 'Sam Ortiz');
      await page.goBack();
      await expect.poll(() => stack.layers()).toEqual(['Settings', 'Members']);
      await expect(page.getByRole('button', { name: 'Change role for Sam Ortiz' })).toBeFocused();
      // Each Back is handled before the next, as a person's would be.
      await page.goBack();
      await expect.poll(() => stack.layers()).toEqual(['Settings']);
      await page.goBack();
      await expect.poll(() => stack.layers()).toEqual([]);
      await expect(page).toHaveURL(/\/craft\/dialog-stack$/);
      await page.goBack();
      await expect(page).toHaveURL(/\/craft$/);
    });

    test('after closing the stack another way, Back leaves the page', async ({ page }) => {
      const stack = stackOf(page);
      await page.locator('#open-settings').click();
      await stack.escape();
      await expect.poll(() => stack.layers()).toEqual([]);
      await page.waitForTimeout(300);
      await page.goBack();
      await expect(page).toHaveURL(/\/craft$/);
    });

    test("closing after the app navigates doesn't undo the navigation", async ({ page }) => {
      const stack = stackOf(page);
      await page.locator('#open-settings').click();
      // A router moving on from inside a layer, then closing it.
      await page.evaluate(() => {
        history.pushState(null, '', '?tab=billing');
        document.querySelector<HTMLElement>('dialog-stack [data-part="close"]')?.click();
      });
      await expect.poll(() => stack.layers()).toEqual([]);
      await page.waitForTimeout(300);
      await expect(page).toHaveURL(/\?tab=billing$/);
    });

    test('asks about unsaved changes, and stays', async ({ page }) => {
      const stack = stackOf(page);
      await page.locator('#interrupt').uncheck();
      await page.getByRole('button', { name: 'Edit address' }).click();
      await page.getByRole('textbox', { name: 'Street' }).fill('99 New St');
      await page.goBack();
      await expect(page.getByRole('alertdialog', { name: 'Discard changes?' })).toBeVisible();
      await expect(page).toHaveURL(/\/craft\/dialog-stack$/);
      // And Back again answers the question rather than the form.
      await page.goBack();
      await expect.poll(() => stack.layers()).toEqual(['Shipping address']);
    });
  });
});
