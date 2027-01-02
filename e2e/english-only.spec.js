import { expect, test } from '@playwright/test';

test('the hub is English only, even on a device set to German', async ({ browser }) => {
  const context = await browser.newContext({
    locale: 'de-DE',
    viewport: { width: 390, height: 844 }
  });
  const page = await context.newPage();
  // A choice saved by an earlier version must not bring German back.
  await page.addInitScript(() => localStorage.setItem('lx_family_language', 'de'));
  await page.goto('/');
  await expect(page.getByPlaceholder('Enter family name', { exact: true })).toBeVisible({ timeout: 20000 });
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('button', { name: 'Deutsch', exact: true })).toHaveCount(0);
  await context.close();
});
