import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { ListingContext } from '@/application/ports/data-sources';
import { currencyCode } from '@/domain/shared/currency';
import { groupExchangeCodes } from '@/infrastructure/db/repositories/exchange-code-repository';
import { createAlphaVantageProvider } from '@/infrastructure/providers/alpha-vantage/adapter';
import { createDataSources } from '@/infrastructure/providers/data-sources';
import { createFmpProvider } from '@/infrastructure/providers/fmp/adapter';
import { createFrankfurterProvider } from '@/infrastructure/providers/frankfurter/adapter';
import { createLeiResolver } from '@/infrastructure/providers/gleif/lei-resolver';
import { createOpenFigiProvider } from '@/infrastructure/providers/openfigi/adapter';
import type { KnownProviderId } from '@/infrastructure/providers/provider-catalog';
import {
  createSecEdgarStatementsProvider,
  createSecTickerDirectory,
} from '@/infrastructure/providers/sec-edgar/adapter';
import { createTwelveDataProvider } from '@/infrastructure/providers/twelve-data/adapter';
import { createXbrlFilingsStatementsProvider } from '@/infrastructure/providers/xbrl-filings/adapter';
import { createFixtureFetchJson, type FixtureRoute } from './fixture-fetch';
import { FIXTURE_ROUTES } from './fixture-routes';

const ROOT = process.cwd();
const clock = { now: () => new Date('2026-12-20T10:00:00.000Z') };

/** Az M02 migráció tőzsdekód-táblája – ugyanaz, amit élesben a repository tölt be. */
function exchangeCodesFromMigration() {
  const sql = readFileSync(
    join(ROOT, 'supabase/migrations/20261219175555_market_data.sql'),
    'utf8',
  );
  const rows = [...sql.matchAll(/\('([a-z_]+)', '([A-Za-z0-9]+)', '([A-Z0-9]{4})'\)/g)].map(
    (m) => ({
      provider_id: m[1] ?? '',
      provider_code: m[2] ?? '',
      mic: m[3] ?? '',
    }),
  );
  const mics = [...sql.matchAll(/^\s+\('([A-Z0-9]{4})', (?:'[A-Z0-9]{4}'|null),/gm)].map(
    (m) => m[1] ?? '',
  );
  return groupExchangeCodes([
    ...rows,
    ...mics.map((mic) => ({ provider_id: 'twelve_data', provider_code: mic, mic })),
  ]);
}

/** A container fixture-ágával azonos összeállítás (valódi adapterek + fixture-fetch). */
function fixtureDataSources() {
  const fetchJson = vi.fn(createFixtureFetchJson(FIXTURE_ROUTES));
  const http = { fetchJson };
  const exchangeCodes = exchangeCodesFromMigration();
  const codes = (id: KnownProviderId) => exchangeCodes.get(id) ?? new Map<string, string>();
  const key = 'fixture-mode';
  const sources = createDataSources(
    {
      sec: {
        configured: true,
        statements: createSecEdgarStatementsProvider({ ...http, userAgent: key, clock }),
        directory: createSecTickerDirectory({
          ...http,
          userAgent: key,
          clock,
          exchangeCodes: codes('sec_edgar'),
        }),
      },
      xbrlFilings: createXbrlFilingsStatementsProvider({ ...http, clock }),
      openFigi: createOpenFigiProvider({ ...http, clock, exchangeCodes: codes('openfigi') }),
      leiResolver: createLeiResolver({ ...http, clock }),
      frankfurter: {
        ecb: createFrankfurterProvider({ ...http, source: 'ECB', clock }),
        mnb: createFrankfurterProvider({ ...http, source: 'MNB', clock }),
      },
      alphaVantage: {
        configured: true,
        provider: createAlphaVantageProvider({
          ...http,
          apiKey: key,
          clock,
          exchangeCodes: codes('alpha_vantage'),
          sleep: async () => undefined,
        }),
      },
      fmp: {
        configured: true,
        provider: createFmpProvider({ ...http, apiKey: key, clock, exchangeCodes: codes('fmp') }),
      },
      twelveData: {
        configured: true,
        provider: createTwelveDataProvider({
          ...http,
          apiKey: key,
          clock,
          exchangeCodes: codes('twelve_data'),
        }),
      },
    },
    { quota: { consume: async () => true }, log: { write: async () => undefined }, exchangeCodes },
  );
  return { sources, fetchJson };
}

const listing = (
  exchangeMic: string,
  symbol: string,
  currency: string,
  providerSymbols: Record<string, string>,
): ListingContext => ({
  listingId: 'l-1',
  instrumentId: 'i-1',
  instrumentType: 'stock',
  exchangeMic,
  symbol,
  tradingCurrency: currencyCode(currency),
  providerSymbols,
});

describe('fixture-routes', () => {
  it('minden útvonal fájlja létezik és érvényes JSON; a nevek egyediek', () => {
    const names = new Set<string>();
    for (const route of FIXTURE_ROUTES) {
      expect(existsSync(join(ROOT, route.file)), route.file).toBe(true);
      expect(
        () => JSON.parse(readFileSync(join(ROOT, route.file), 'utf8')),
        route.file,
      ).not.toThrow();
      expect(names.has(route.name), route.name).toBe(false);
      names.add(route.name);
    }
  });

  it('a fixture-ök nem tartalmaznak kulcsot vagy e-mail-címet', () => {
    for (const route of FIXTURE_ROUTES) {
      const text = readFileSync(join(ROOT, route.file), 'utf8');
      expect(text, route.file).not.toMatch(/apikey=|api_key=|token=|[\w.+-]+@[\w-]+\.[\w.]+/i);
    }
  });
});

describe('createFixtureFetchJson', () => {
  const routes: FixtureRoute[] = [
    { name: 'a', file: 'a.json', matches: (url) => url.pathname === '/a' },
    {
      name: 'b',
      file: 'b.json',
      matches: (_url, body) => (body as { q?: string } | null)?.q === 'x',
      transform: () => ['transformed'],
    },
  ];
  const read = vi.fn((file: string) => ({ file }));

  it('URL és kérés-törzs szerint illeszt; a transform lefut; nem illeszkedő kérés → 404 (nincs hálózat)', async () => {
    const fetchJson = createFixtureFetchJson(routes, read);
    expect(await fetchJson('https://x.test/a')).toEqual({
      ok: true,
      status: 200,
      json: { file: 'a.json' },
    });
    expect(
      await fetchJson('https://x.test/b', {
        init: { method: 'POST', body: JSON.stringify({ q: 'x' }) },
      }),
    ).toEqual({
      ok: true,
      status: 200,
      json: ['transformed'],
    });
    expect(await fetchJson('https://x.test/b', { init: { body: 'nem json' } })).toEqual({
      ok: false,
      error: 'NOT_FOUND',
      status: 404,
    });
    expect(await fetchJson(new URL('https://x.test/c'))).toEqual({
      ok: false,
      error: 'NOT_FOUND',
      status: 404,
    });
  });
});

describe('fixture mód – valódi adapterek a rögzített válaszokon', () => {
  it('keresés „SAP”: Twelve Data – több tőzsde, köztük a budapesti HUF-ban', async () => {
    const { sources } = fixtureDataSources();
    const result = await sources.searchInstruments('SAP');
    expect(result.ok && result.provenance.providerId).toBe('twelve_data');
    expect(result.ok && result.data.map((c) => `${c.exchangeMic}:${c.tradingCurrency}`)).toEqual(
      expect.arrayContaining(['XETR:EUR', 'XBUD:HUF', 'XNYS:USD']),
    );
  });

  it('keresés ISIN-nel: OpenFIGI + Twelve Data pénznem-pótlással', async () => {
    const { sources } = fixtureDataSources();
    const result = await sources.searchInstruments('DE0007164600');
    expect(result.ok && result.data.find((c) => c.exchangeMic === 'XETR')).toMatchObject({
      isin: 'DE0007164600',
      tradingCurrency: 'EUR',
    });
  });

  it('SAP (Xetra): AV napvégi ár, napi és heti idősor; az osztalékhoz nincs fixture → NOT_FOUND', async () => {
    const { sources } = fixtureDataSources();
    const sap = listing('XETR', 'SAP', 'EUR', await sources.deriveProviderSymbols('XETR', 'SAP'));
    const quote = await sources.latestQuote(sap);
    expect(quote.ok && quote.data.price.toFixed()).toBe('187.2');
    const daily = await sources.priceHistory(sap, {
      from: '2021-12-20',
      to: '2026-12-20',
      interval: '1d',
    });
    expect(daily.ok && daily.data).toHaveLength(100);
    const weekly = await sources.priceHistory(sap, {
      from: '2001-12-20',
      to: '2026-12-20',
      interval: '1wk',
    });
    expect(weekly.ok && weekly.data).toHaveLength(60);
    expect((await sources.dividends(sap)).ok).toBe(false);
  });

  it('AAPL (Nasdaq): FMP ár; SEC CIK és SEC-kimutatás', async () => {
    const { sources } = fixtureDataSources();
    const aapl = listing(
      'XNAS',
      'AAPL',
      'USD',
      await sources.deriveProviderSymbols('XNAS', 'AAPL'),
    );
    const quote = await sources.latestQuote(aapl);
    expect(quote.ok && [quote.provenance.providerId, quote.data.price.toFixed()]).toEqual([
      'fmp',
      '337.76',
    ]);
    const company = await sources.findCompanyIdentity('AAPL');
    expect(company.ok && company.data.cik).toBe('0000320193');
    const statements = await sources.statements(
      { instrumentId: 'i-1', identifiers: [{ idType: 'CIK', value: '0000320193' }], listing: aapl },
      { periodTypes: ['FY'], limit: 2 },
    );
    expect(statements.ok && statements.data.periods[0]?.incomeStatement.revenue?.toFixed()).toBe(
      '478834000000',
    );
  });

  it('OTP: LEI a pontos névből, ESEF-kimutatás a filings.xbrl.org-ról', async () => {
    const { sources } = fixtureDataSources();
    const lei = await sources.findLei({ isin: 'HU0000061726', name: 'OTP Bank Nyrt.' });
    expect(lei.ok && lei.data).toEqual({
      lei: '529900W3MOO00A18X956',
      legalName: 'OTP Bank Nyrt.',
    });
    // A kereső „OTP Bank Plc” nevével: ISIN-ország (HU) + alapnév → ugyanaz a LEI (T-06-18).
    const byPlcName = await sources.findLei({ isin: 'HU0000061726', name: 'OTP Bank Plc' });
    expect(byPlcName.ok && byPlcName.data.lei).toBe('529900W3MOO00A18X956');
    const otp = listing('XBUD', 'OTP', 'HUF', await sources.deriveProviderSymbols('XBUD', 'OTP'));
    const statements = await sources.statements(
      {
        instrumentId: 'i-1',
        identifiers: [{ idType: 'LEI', value: '529900W3MOO00A18X956' }],
        listing: otp,
      },
      { periodTypes: ['FY', 'Q'], limit: 3 },
    );
    expect(statements.ok && statements.data.periods.map((p) => p.period.fiscalYear)).toEqual([
      2025, 2024, 2023,
    ]);
  });

  it('SAP (Xetra): ISIN → GLEIF LEI + hivatalos név → SEC CIK a pontos névvel (T-06-17)', async () => {
    const { sources } = fixtureDataSources();
    const lei = await sources.findLei({ isin: 'DE0007164600', name: 'SAP SE' });
    expect(lei.ok && lei.data).toEqual({ lei: '529900D6BF99LW9R2E68', legalName: 'SAP SE' });
    const company = await sources.findCompanyByLegalName('SAP SE');
    expect(company.ok && company.data.cik).toBe('0001000184');
  });

  it('deviza: ECB EUR → HUF, USD (a fixture csak a kért pénznemeket adja)', async () => {
    const { sources } = fixtureDataSources();
    const result = await sources.fxRates(currencyCode('EUR'), [
      currencyCode('HUF'),
      currencyCode('USD'),
    ]);
    expect(result.ok && result.data.map((rate) => `${rate.quote}:${rate.rate.toFixed()}`)).toEqual([
      'HUF:365.7',
      'USD:1.0704',
    ]);
  });

  it('nem rögzített kérés (pl. ismeretlen ticker) → nincs hálózat, a lánc NOT_FOUND-dal ér véget', async () => {
    const { sources, fetchJson } = fixtureDataSources();
    const result = await sources.searchInstruments('ZZZNOPE');
    expect(result.ok).toBe(false);
    expect(fetchJson).toHaveBeenCalled();
    for (const [, options] of fetchJson.mock.calls) expect(options?.dependencies).toBeUndefined();
  });
});
