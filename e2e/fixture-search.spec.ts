import { expect, test } from '@playwright/test';
import { deleteInstrumentByListing, isIsolatedE2eDatabase } from './support/market-data';

/**
 * A Phase 06 fő E2E-tesztje (16. fejezet, 6. teszt) FIXTURE módban (`DATA_PROVIDER_MODE=fixture`):
 * keresés „SAP” → több tőzsdei találat a saját pénznemével → hozzáadás → instrumentum-oldal MOCK jelöléssel →
 * ismételt keresésnél „Már hozzáadott”. A szolgáltatói válaszok a rögzített valódi válaszok; nincs külső hívás.
 * Élő módú vagy külső szerveren (E2E_BASE_URL) a teszt kimarad: ne fogyasszon valódi kvótát, és ne érjen élő adathoz.
 */
test.describe.configure({ mode: 'serial' });

// A teszt hozzáad és töröl: csak a külön E2E teszt-adatbázisban fut (T-06-19), a fejlesztői adatbázisban soha.
test.skip(!isIsolatedE2eDatabase(), 'Csak a külön E2E teszt-adatbázissal fut (npm run test:e2e).');

test.beforeAll(async () => {
  await deleteInstrumentByListing('XETR', 'SAP');
});

test.afterAll(async () => {
  await deleteInstrumentByListing('XETR', 'SAP');
});

async function openSearch(page: import('@playwright/test').Page) {
  const input = page.getByRole('combobox', { name: 'Instrumentum keresése' });
  // A billentyűfigyelő a hidratálás után él: addig ismételjük, amíg a párbeszéd meg nem nyílik.
  await expect(async () => {
    if (!(await input.isVisible())) await page.keyboard.press('Control+k');
    await expect(input).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 10_000 });
  return input;
}

test('keresés „SAP” → hozzáadás (Xetra) → instrumentum-oldal; másodszor „Már hozzáadott”', async ({
  page,
}) => {
  await page.goto('/');
  const mockBadge = page.locator('[data-testid="demo-badge"][data-kind="MOCK"]').first();
  test.skip(
    !(await mockBadge.isVisible()),
    'Csak fixture módú szerveren fut (DATA_PROVIDER_MODE=fixture).',
  );

  const input = await openSearch(page);
  await input.fill('SAP');

  const results = page.getByTestId('search-result');
  await expect(results.filter({ hasText: 'XETR · EUR' }).first()).toBeVisible({ timeout: 15_000 });
  await expect(results.filter({ hasText: 'XBUD · HUF' }).first()).toBeVisible();
  await expect(results.filter({ hasText: 'XNYS · USD' }).first()).toBeVisible();

  await results
    .filter({ hasText: 'SAP SE' })
    .filter({ hasText: 'SAP · XETR · EUR' })
    .first()
    .click();

  await expect(page).toHaveURL(/\/stocks\/[0-9a-f-]{36}$/, { timeout: 30_000 });
  await expect(page.getByRole('heading', { level: 1, name: 'SAP SE' })).toBeVisible();
  await expect(page.locator('main [data-kind="MOCK"]')).toBeVisible();
  // Xetrán felvett SAP-hoz nincs CIK és (ESEF-ben) LEI-kimutatás → üres állapot, nem 0.
  await expect(page.getByText('Nincs tárolt kimutatás')).toBeVisible();

  // T-07-03: Áttekintés kártyák – az ár a forrással; a kimutatásra épülő mutató hiányzik („—”), nem 0.
  const card = (id: string) => page.locator(`[data-testid="metric-card"][data-metric="${id}"]`);
  await expect(card('price')).toContainText('187,20 EUR');
  await expect(card('price')).toContainText('Forrás: Alpha Vantage · 2026. 12. 18.');
  await expect(card('market_cap')).toHaveAttribute('data-status', 'missing');
  await expect(card('market_cap')).toContainText('—');
  await expect(card('beta')).toContainText('Nincs forrásunk a bétához.');

  // T-07-11: árfolyamgrafikon – a rögzített AV napi + heti idősorból; az időszakváltó a hozamot váltja.
  await expect(page.getByTestId('price-chart')).toBeVisible();
  const ranges = page.getByRole('group', { name: 'Időszak' });
  await ranges.getByRole('button', { name: '1H' }).click();
  await expect(ranges.getByRole('button', { name: '1H' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('price-range-return')).toContainText('Időszaki hozam (1H)');

  // T-07-02: fejléc (ár, jegyzés, lefedettség: csak ár → 3. szint) és fülek; fülváltás URL-lel.
  await expect(page.getByTestId('stock-price')).toContainText('187,20 EUR');
  await expect(page.getByTestId('stock-listing')).toContainText(
    'SAP · Xetra (Deutsche Börse) (XETR) · EUR',
  );
  await expect(page.getByTestId('coverage-tier')).toHaveAttribute('data-tier', '3');
  await expect(page.getByRole('button', { name: 'Portfólióhoz' })).toBeDisabled();
  const tabs = page.getByRole('navigation', { name: 'Részvényelemzés fülei' });
  await expect(tabs.getByRole('link', { name: 'Áttekintés' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await tabs.getByRole('link', { name: 'Növekedés' }).click();
  await expect(page).toHaveURL(/\/stocks\/[0-9a-f-]{36}\/growth$/);
  await expect(tabs.getByRole('link', { name: 'Növekedés' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(page.getByRole('heading', { level: 2, name: 'Növekedés' })).toBeVisible();
  // Az <Activity> a korábbi fület rejtve a DOM-ban tartja → csak a látható elemet nézzük.
  // T-07-05: kimutatás nélkül magyarázó üres állapot (nem 0%).
  await expect(
    page
      .getByText('A forrás nem közöl éves kimutatást ehhez a részvényhez.')
      .filter({ visible: true }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'SAP SE' })).toBeVisible();

  // T-07-04: Pénzügyi kimutatások – kimutatás nélkül magyarázó üres állapot; az időszakváltó az URL-ben.
  await tabs.getByRole('link', { name: 'Pénzügyi kimutatások' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Eredménykimutatás' })).toBeVisible();
  await expect(
    page
      .getByText('A forrás nem közöl éves kimutatást ehhez a részvényhez.')
      .filter({ visible: true }),
  ).toBeVisible();
  const periods = page.getByRole('navigation', { name: 'Időszak' });
  await periods.getByRole('link', { name: 'Negyedéves' }).click();
  await expect(page).toHaveURL(/\/financials\?period=Q$/);
  await expect(periods.getByRole('link', { name: 'Negyedéves' })).toHaveAttribute(
    'aria-current',
    'true',
  );
  await expect(
    page.getByText(/nem közöl negyedéves adatot/).filter({ visible: true }),
  ).toBeVisible();

  // T-07-07: Mérleg – kimutatás nélkül magyarázó üres állapot, grafikon nélkül.
  await tabs.getByRole('link', { name: 'Mérleg' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Mérleg' })).toBeVisible();
  await expect(
    page
      .getByText('A forrás nem közöl éves kimutatást ehhez a részvényhez.')
      .filter({ visible: true }),
  ).toBeVisible();

  // T-07-08: Cash flow – kimutatás nélkül üres állapot; az FCF-hozam hiányzik („—”), nem 0.
  await tabs.getByRole('link', { name: 'Cash flow' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Cash flow' })).toBeVisible();
  await expect(
    page
      .getByText('A forrás nem közöl éves kimutatást ehhez a részvényhez.')
      .filter({ visible: true }),
  ).toBeVisible();
  await expect(
    page.locator('[data-testid="metric-card"][data-metric="fcf_yield"]').filter({ visible: true }),
  ).toHaveAttribute('data-status', 'missing');

  // T-07-09: Értékeltség – kimutatás nélkül a mutatók hiányoznak, okkal; nincs 0.
  await tabs.getByRole('link', { name: 'Értékeltség' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Értékeltség' })).toBeVisible();
  const valuation = page.getByTestId('valuation-table').filter({ visible: true });
  await expect(valuation.locator('[data-metric="pe"]')).toHaveAttribute('data-status', 'missing');
  await expect(valuation.locator('[data-metric="forward_pe"]')).toContainText(
    'Nincs forrásunk elemzői EPS-becsléshez.',
  );
  // T-07-10 (fázisdokumentum 16. fejezet, 5. teszt): a P/E ⓘ súgója a bemeneteket és a képletet mutatja.
  await valuation.getByRole('button', { name: 'Képlet és forrás: P/E' }).click();
  const formulaInfo = page.getByTestId('formula-info');
  await expect(formulaInfo).toContainText('P/E = Ár / EPS (TTM, hígított)');
  await expect(formulaInfo.getByTestId('formula-inputs')).toContainText('Árfolyam');
  await expect(formulaInfo.getByTestId('formula-inputs')).toContainText('187,2');
  await page.keyboard.press('Escape');
  await expect(formulaInfo).toHaveCount(0);

  // T-07-06: Profitabilitás – kimutatás nélkül magyarázó üres állapot.
  await tabs.getByRole('link', { name: 'Profitabilitás' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Profitabilitás' })).toBeVisible();
  await expect(
    page
      .getByText('A forrás nem közöl éves kimutatást ehhez a részvényhez.')
      .filter({ visible: true }),
  ).toBeVisible();

  // T-07-12: a megnyitott részvény a „Legutóbb elemzett” listában és a részvénytáblában is szerepel.
  await page.getByRole('link', { name: 'Részvények', exact: true }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Részvények' })).toBeVisible();
  const recent = page.getByTestId('recent-stocks').filter({ visible: true });
  await expect(recent).toContainText('SAP SE');
  await expect(recent).toContainText('SAP · XETR');
  await expect(page.getByTestId('stock-list').filter({ visible: true })).toContainText(
    '187,20 EUR',
  );

  const again = await openSearch(page);
  await again.fill('SAP');
  await expect(page.getByText('Már hozzáadott')).toBeVisible({ timeout: 15_000 });
  await expect(
    results.filter({ hasText: 'Xetra (Deutsche Börse)' }).filter({ hasText: 'Megnyitás' }),
  ).toBeVisible();
});
