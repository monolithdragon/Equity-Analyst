import { expect, test } from '@playwright/test';

/** `demo`: még helyőrző / DEMO-adatos oldal (DEMO-jelvény); a valódi adatot mutató oldalon nincs DEMO-jelvény. */
const PAGES = [
  { path: '/', heading: 'Áttekintés', demo: true },
  { path: '/stocks', heading: 'Részvények', demo: false },
  { path: '/etfs', heading: 'ETF-ek', demo: true },
  { path: '/portfolio', heading: 'Portfólió', demo: true },
  { path: '/watchlist', heading: 'Figyelőlista', demo: true },
  { path: '/compare', heading: 'Összehasonlítás', demo: true },
  { path: '/settings', heading: 'Beállítások', demo: true },
] as const;

for (const target of PAGES) {
  test(`betölt: ${target.heading}`, async ({ page }) => {
    await page.goto(target.path);
    await expect(page.getByRole('heading', { level: 1, name: target.heading })).toBeVisible();
    const demoBadges = page.locator('main [data-testid="demo-badge"][data-kind="DEMO"]');
    if (target.demo) await expect(demoBadges.first()).toBeVisible();
    else await expect(demoBadges).toHaveCount(0);
    await expect(page).toHaveTitle(new RegExp(target.heading));
  });
}

test('ismeretlen útvonal → magyar 404 oldal', async ({ page }) => {
  await page.goto('/nincs-ilyen-oldal');
  await expect(page.getByRole('heading', { name: /nem található/ })).toBeVisible();
});
