import { expect, test } from '@playwright/test';

test('sötét téma bekapcsolása és megmaradása újratöltés után', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Téma váltása' }).click();
  await page.getByRole('menuitemradio', { name: 'Sötét' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
});

test('világos téma kiválasztása eltávolítja a sötét osztályt', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.getByRole('button', { name: 'Téma váltása' }).click();
  await page.getByRole('menuitemradio', { name: 'Világos' }).click();
  await expect(page.locator('html')).not.toHaveClass(/dark/);
});
