import { srCaptionsPlaywright } from '@mikekeegan/sr-captions';
import { unblockButtonPlaywright } from '@mikekeegan/unblock-button';
import { expect, test } from '@playwright/test';

test.describe('unblock button page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/craft/unblock-button');
  });

  test('counts what the form still needs and focuses the first field when pressed', async ({
    page,
  }) => {
    const form = page.getByRole('form', { name: 'With unblock-button' });
    const submit = unblockButtonPlaywright(form.locator('unblock-button'));
    expect(await submit.isUnavailable()).toBe(true);
    expect(await submit.reason()).toBe('2 things left');

    await submit.press();
    const name = form.getByRole('textbox', { name: 'Full name' });
    await expect(name).toBeFocused();
    await expect(name).toHaveAccessibleDescription('Enter your full name.');
  });

  test("shows a field's error without moving the rest of the form", async ({ page }) => {
    const form = page.getByRole('form', { name: 'With unblock-button' });
    // Relative to the form, because focusing the field can scroll the page.
    const offset = () =>
      form.evaluate((element) => {
        const button = element.querySelector('button');
        return (button?.getBoundingClientRect().top ?? 0) - element.getBoundingClientRect().top;
      });
    const before = await offset();
    await unblockButtonPlaywright(form.locator('unblock-button')).press();
    await expect(form.getByRole('textbox', { name: 'Full name' })).toHaveAccessibleDescription(
      'Enter your full name.',
    );
    // Firefox's positions pick up rounding error, far below a pixel, once the page has scrolled.
    expect(await offset()).toBeCloseTo(before, 1);
  });

  test('submits with Enter once the form is filled', async ({ page }) => {
    const form = page.getByRole('form', { name: 'With unblock-button' });
    await form.getByRole('textbox', { name: 'Full name' }).fill('Sam Rivera');
    await form.getByRole('textbox', { name: 'Licence number' }).fill('D123-4567');
    const submit = unblockButtonPlaywright(form.locator('unblock-button'));
    expect(await submit.isUnavailable()).toBe(false);
    await form.getByRole('textbox', { name: 'Licence number' }).press('Enter');
    await expect(form.getByRole('status')).toContainText('Submitted');
  });

  test('offers an action when the fix is elsewhere, from the keyboard too', async ({ page }) => {
    const group = page.getByRole('group', { name: 'Blocked by something else' });
    const renew = unblockButtonPlaywright(group.locator('unblock-button'));
    expect(await renew.reason()).toBe('Renewal opens 60 days before your licence expires.');

    await group.getByRole('button', { name: 'Renew online' }).focus();
    await page.keyboard.press('Enter');
    expect(await renew.action()).toBe('Remind me when it opens');
    await expect(group.getByRole('button', { name: 'Remind me when it opens' })).toBeFocused();

    await renew.dismiss();
    expect(await renew.action()).toBeNull();
    await expect(group.getByRole('button', { name: 'Renew online' })).toBeFocused();

    await renew.press();
    await renew.pressAction();
    await expect(group.getByRole('status')).toContainText('remind you');
  });

  test("marks an unavailable button with a dashed outline the page's styles can't remove", async ({
    page,
  }) => {
    const submit = page.getByRole('form', { name: 'With unblock-button' }).getByRole('button', {
      name: 'Submit',
    });
    await expect(submit).toHaveCSS('outline-style', 'dashed');
    // The page gives the button a solid border, which would show through the dashes.
    await expect(submit).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)');
  });

  test('hangs the action off the button and says the reason once', async ({ page }) => {
    const group = page.getByRole('group', { name: 'Blocked by something else' });
    const button = group.getByRole('button', { name: 'Renew online' });
    const reasons = group.getByText('Renewal opens 60 days before your licence expires.');
    await expect(reasons).toHaveCount(1);

    await unblockButtonPlaywright(group.locator('unblock-button')).press();
    const dialog = group.getByRole('dialog');
    await expect(dialog).toBeVisible();
    const buttonBox = await button.boundingBox();
    const dialogBox = await dialog.boundingBox();
    const gap = (dialogBox?.y ?? 0) - ((buttonBox?.y ?? 0) + (buttonBox?.height ?? 0));
    expect(gap).toBeGreaterThan(0);
    expect(gap).toBeLessThan(24);
    await expect(reasons.filter({ visible: true })).toHaveCount(1);
  });

  test("restyles the action through the component's custom properties", async ({ page }) => {
    const group = page.getByRole('group', { name: 'Blocked by something else' });
    await group.getByRole('radio', { name: 'outline' }).check();
    await unblockButtonPlaywright(group.locator('unblock-button')).press();
    const action = group.getByRole('button', { name: 'Remind me when it opens' });
    await expect(action).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(action).toHaveCSS('border-top-left-radius', '999px');
  });

  test('starts the form over', async ({ page }) => {
    const form = page.getByRole('form', { name: 'With unblock-button' });
    const submit = unblockButtonPlaywright(form.locator('unblock-button'));
    await submit.press();
    await form.getByRole('textbox', { name: 'Full name' }).fill('Sam Rivera');
    await form.getByRole('textbox', { name: 'Licence number' }).fill('D123-4567');
    await submit.press();
    await expect(form.getByRole('status')).toContainText('Submitted');

    await form.getByRole('button', { name: 'Start over' }).click();
    await expect(form.getByRole('status')).toHaveText('');
    await expect(form.getByRole('textbox', { name: 'Full name' })).toHaveValue('');
    await expect(form.getByRole('textbox', { name: 'Full name' })).toHaveAccessibleDescription(
      'As it appears on your licence.',
    );
    await expect.poll(() => submit.reason()).toBe('2 things left');
  });

  test('is linked from the Craft page', async ({ page }) => {
    await page.goto('/craft');
    await page.getByRole('link', { name: 'Unblock button' }).click();
    await expect(page).toHaveURL(/\/craft\/unblock-button$/);
  });

  test('compares against a plain disabled button, which keyboard users never reach', async ({
    page,
  }) => {
    const form = page.getByRole('form', { name: 'A plain disabled button' });
    await expect(form.getByRole('button', { name: 'Submit' })).toBeDisabled();
    await form.getByRole('textbox', { name: 'Licence number' }).focus();
    await page.keyboard.press('Tab');
    await expect(form.getByRole('button', { name: 'Submit' })).not.toBeFocused();
    const captions = srCaptionsPlaywright(page.locator('sr-captions:has(#plain)'));
    // The form's name comes first when focus enters it, depending on when the captions loaded.
    await expect.poll(() => captions.latest()).toMatch(/(^|\. )Start over, button$/);
  });

  test('captions what a screen reader hears on the unblock button', async ({ page }) => {
    const form = page.getByRole('form', { name: 'With unblock-button' });
    await form.getByRole('textbox', { name: 'Licence number' }).focus();
    await page.keyboard.press('Tab');
    await expect(form.getByRole('button', { name: 'Submit' })).toBeFocused();
    const captions = srCaptionsPlaywright(page.locator('sr-captions:has(#unblock)'));
    await expect
      .poll(() => captions.latest())
      .toMatch(/(^|\. )Submit, button, unavailable\. 2 things left$/);
  });
});
