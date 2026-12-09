import { explainedButtonPlaywright } from '@mikekeegan/explained-button';
import { expect, test } from '@playwright/test';

test.describe('explained button on /craft', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/craft');
  });

  test('counts what the form still needs and focuses the first field when pressed', async ({
    page,
  }) => {
    const form = page.getByRole('form', { name: 'Blocked by the form' });
    const submit = explainedButtonPlaywright(form.locator('explained-button'));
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
    await explainedButtonPlaywright(form.locator('explained-button')).press();
    await expect(form.getByRole('textbox', { name: 'Full name' })).toHaveAccessibleDescription(
      'Enter your full name.',
    );
    expect(await offset()).toBe(before);
  });

  test('submits with Enter once the form is filled', async ({ page }) => {
    const form = page.getByRole('form', { name: 'Blocked by the form' });
    await form.getByRole('textbox', { name: 'Full name' }).fill('Sam Rivera');
    await form.getByRole('textbox', { name: 'Licence number' }).fill('D123-4567');
    const submit = explainedButtonPlaywright(form.locator('explained-button'));
    expect(await submit.isUnavailable()).toBe(false);
    await form.getByRole('textbox', { name: 'Licence number' }).press('Enter');
    await expect(form.getByRole('status')).toContainText('Submitted');
  });

  test('offers an action when the fix is elsewhere, from the keyboard too', async ({ page }) => {
    const group = page.getByRole('group', { name: 'Blocked by something else' });
    const renew = explainedButtonPlaywright(group.locator('explained-button'));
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
});
