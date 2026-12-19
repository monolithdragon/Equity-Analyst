import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 375, height: 812 } });

test('mobilmenü: megnyitás és navigálás', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Menü megnyitása' }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Részvények' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Részvények' })).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden();
});
