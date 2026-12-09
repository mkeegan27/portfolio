import { unblockButtonPlaywright } from '@mikekeegan/unblock-button';
import { expect, test } from '@playwright/test';

test.describe('unblock button on /craft', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/craft');
  });

  test('counts what the form still needs and focuses the first field when pressed', async ({
    page,
  }) => {
    const form = page.getByRole('form', { name: 'Blocked by the form' });
    const submit = unblockButtonPlaywright(form.locator('unblock-button'));
    expect(await submit.isUnavailable()).toBe(true);
    expect(await submit.reason()).toBe('2 things left');

    await submit.press();
    const name = form.getByRole('textbox', { name: 'Full name' });
    await expect(name).toBeFocused();
    await expect(name).toHaveAccessibleDescription('Enter your full name.');
  });

  test("shows a field's error without moving the rest of the form", async ({ page }) => {
    const form = page.getByRole('form', { name: 'Blocked by the form' });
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
    expect(await offset()).toBe(before);
  });

  test('submits with Enter once the form is filled', async ({ page }) => {
    const form = page.getByRole('form', { name: 'Blocked by the form' });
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
    const submit = page.getByRole('form', { name: 'Blocked by the form' }).getByRole('button', {
      name: 'Submit',
    });
    await expect(submit).toHaveCSS('outline-style', 'dashed');
  });

  test('starts the form over', async ({ page }) => {
    const form = page.getByRole('form', { name: 'Blocked by the form' });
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
});
