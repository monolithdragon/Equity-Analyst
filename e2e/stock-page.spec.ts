import { expect, test } from '@playwright/test';

/** T-07-02: a részvényoldal layoutja érvénytelen és ismeretlen azonosítóra a magyar „nem található” oldalt adja. */
test('érvénytelen részvényazonosító → „A részvény nem található”', async ({ page }) => {
  await page.goto('/stocks/nem-uuid/growth');
  await expect(
    page.getByRole('heading', { level: 1, name: 'A részvény nem található' }),
  ).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Részvényelemzés fülei' })).toHaveCount(0);
});

test('nem létező (de érvényes) azonosító → „A részvény nem található”', async ({ page }) => {
  await page.goto('/stocks/00000000-0000-4000-8000-000000000000');
  await expect(
    page.getByRole('heading', { level: 1, name: 'A részvény nem található' }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Vissza a részvénylistához' })).toBeVisible();
});
