import { expect, test } from '@playwright/test';

/**
 * Globális kereső (T-06-13). A keresési API-t a böngészőben helyettesítjük (`page.route`), így a teszt nem hív
 * külső szolgáltatót és nem fogyaszt kvótát. A valódi (fixture módú) keresés → hozzáadás → oldal folyamat
 * E2E-tesztje a fixture mód (T-06-14) után készül.
 */
const SEARCH_RESPONSE = {
  hits: [
    {
      source: 'provider',
      listingId: null,
      instrumentId: null,
      name: 'SAP SE',
      symbol: 'SAP',
      exchangeMic: 'XETR',
      exchangeName: null,
      tradingCurrency: 'EUR',
      instrumentType: 'stock',
      isin: 'DE0007164600',
      figi: 'BBG000BG7GX2',
      shareClassFigi: 'BBG001S6RK27',
      addable: true,
    },
    {
      source: 'provider',
      listingId: null,
      instrumentId: null,
      name: 'SAP SE',
      symbol: 'SAP',
      exchangeMic: 'XBUD',
      exchangeName: null,
      tradingCurrency: 'HUF',
      instrumentType: 'stock',
      isin: null,
      figi: null,
      shareClassFigi: null,
      addable: true,
    },
    {
      source: 'provider',
      listingId: null,
      instrumentId: null,
      name: 'SAP SE',
      symbol: '1SAP',
      exchangeMic: 'XMIL',
      exchangeName: null,
      tradingCurrency: null,
      instrumentType: 'stock',
      isin: null,
      figi: null,
      shareClassFigi: null,
      addable: false,
    },
  ],
  remote: 'used',
  remoteProviderId: 'twelve_data',
};

test('Ctrl+K megnyitja a keresőt; több tőzsdei találat pénznemmel; pénznem nélkül nem adható hozzá', async ({
  page,
}) => {
  const requested: string[] = [];
  await page.route('**/api/instruments/search**', async (route) => {
    requested.push(new URL(route.request().url()).searchParams.get('q') ?? '');
    await route.fulfill({ json: SEARCH_RESPONSE });
  });
  await page.goto('/');

  const input = page.getByRole('combobox', { name: 'Instrumentum keresése' });
  // A billentyűfigyelő a hidratálás után él: addig ismételjük, amíg a párbeszéd meg nem nyílik.
  await expect(async () => {
    if (!(await input.isVisible())) await page.keyboard.press('Control+k');
    await expect(input).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 10_000 });
  await input.fill('SAP');

  const results = page.getByTestId('search-result');
  await expect(results).toHaveCount(3);
  await expect(page.getByText('XETR · EUR · ISIN DE0007164600')).toBeVisible();
  await expect(page.getByText('XBUD · HUF')).toBeVisible();
  await expect(page.getByText('Nem adható hozzá: pénznem ismeretlen')).toBeVisible();
  // A gépelés közben (debounce) csak a végleges kifejezésre ment kérés.
  expect(requested).toEqual(['SAP']);

  await page.keyboard.press('Escape');
  await expect(input).toBeHidden();
});

test('a felső sáv gombja is megnyitja a keresőt, üresen útmutatóval', async ({ page }) => {
  await page.goto('/stocks');
  await page.getByRole('button', { name: /Keresés ticker, név vagy ISIN/ }).click();
  await expect(page.getByText(/Írj be egy tickert, nevet vagy ISIN-t/)).toBeVisible();
});

test('a kereső API bejelentkezés nélkül 401-et ad (JSON, nem átirányítás)', async ({
  playwright,
  baseURL,
}) => {
  const anonymous = await playwright.request.newContext({
    baseURL,
    storageState: { cookies: [], origins: [] },
  });
  const response = await anonymous.get('/api/instruments/search?q=SAP', { maxRedirects: 0 });
  expect(response.status()).toBe(401);
  expect(await response.json()).toEqual({ error: 'Bejelentkezés szükséges.' });
  await anonymous.dispose();
});

test('bejelentkezve: érvénytelen keresőszó → 400 magyar üzenettel', async ({ request }) => {
  const response = await request.get(`/api/instruments/search?q=${'x'.repeat(65)}`);
  expect(response.status()).toBe(400);
  expect(await response.json()).toEqual({ error: 'A keresett kifejezés 1–64 karakter lehet.' });
});

test('ismeretlen vagy hibás instrumentum-azonosító → 404', async ({ page }) => {
  await page.goto('/stocks/00000000-0000-4000-8000-000000000000');
  await expect(page.getByRole('heading', { name: /nem található/ })).toBeVisible();
  await page.goto('/etfs/nem-uuid');
  await expect(page.getByRole('heading', { name: /nem található/ })).toBeVisible();
});

test('Beállítások: az Adatforrások kártya mind a 8 szolgáltatóval, a kulcsok értéke nélkül', async ({
  page,
}) => {
  await page.goto('/settings');
  await expect(page.getByText('Adatforrások', { exact: true })).toBeVisible();
  const rows = page.getByTestId('provider-status-row');
  await expect(rows).toHaveCount(8);
  await expect(rows.filter({ hasText: 'Frankfurter' })).toContainText('Kulcs nem kell');
  await expect(rows.filter({ hasText: 'Alpha Vantage' })).toContainText('/ 25');
  await expect(page.getByText(/A kulcsok értéke soha nem jelenik meg/)).toBeVisible();
});
