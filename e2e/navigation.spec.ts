import { expect, test } from '@playwright/test';

const PAGES = [
  { path: '/', heading: 'Áttekintés' },
  { path: '/stocks', heading: 'Részvények' },
  { path: '/etfs', heading: 'ETF-ek' },
  { path: '/portfolio', heading: 'Portfólió' },
  { path: '/watchlist', heading: 'Figyelőlista' },
  { path: '/compare', heading: 'Összehasonlítás' },
  { path: '/settings', heading: 'Beállítások' },
] as const;

for (const target of PAGES) {
  test(`betölt: ${target.heading}`, async ({ page }) => {
    await page.goto(target.path);
    await expect(page.getByRole('heading', { level: 1, name: target.heading })).toBeVisible();
    await expect(page.getByTestId('demo-badge').first()).toBeVisible();
    await expect(page).toHaveTitle(new RegExp(target.heading));
  });
}

test('ismeretlen útvonal → magyar 404 oldal', async ({ page }) => {
  await page.goto('/nincs-ilyen-oldal');
  await expect(page.getByRole('heading', { name: /nem található/ })).toBeVisible();
});
