import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { Clock } from '@/application/ports/clock';
import type { ProviderListingRef } from '@/application/ports/provider-refs';
import { currencyCode } from '@/domain/shared/currency';
import type { fetchJson as FetchJson, FetchJsonResult } from '@/infrastructure/http/fetch-json';
import { createTwelveDataProvider } from './adapter';
import { classifyTdError, fromProviderSymbol, toProviderSymbol } from './normalize';

/**
 * Fixture-ök: a Twelve Data valódi válaszai – a T-06-01 saját Basic kulcsos lekérései (SAP keresés, AAPL quote,
 * „Grow plan” hiba) és a dokumentáció nyilvános `demo` kulcsos AAPL-idősora (2026-12-19). Az elvárt keresési
 * eredményt független Python-számítás adta a migráció `twelve_data` tőzsdekód-tábláival.
 */
const ROOT = process.cwd();
const FIXTURES = join(ROOT, 'src/infrastructure/providers/twelve-data/__fixtures__');
const fixture = (name: string): unknown =>
  JSON.parse(readFileSync(join(FIXTURES, `${name}.json`), 'utf8'));
const MIGRATION = readFileSync(
  join(ROOT, 'supabase/migrations/20261219175555_market_data.sql'),
  'utf8',
);
const EXCHANGE_CODES: ReadonlyMap<string, string> = new Map([
  // A migráció: minden ismert MIC önmagára + a Nasdaq szegmens-MIC-jei.
  ...[...MIGRATION.matchAll(/^\s+\('([A-Z0-9]{4})', (?:'[A-Z0-9]{4}'|null),/gm)].map(
    (m) => [m[1], m[1]] as const,
  ),
  ...[...MIGRATION.matchAll(/\('twelve_data', '([A-Z0-9]{4})', '([A-Z0-9]{4})'\)/g)].map(
    (m) => [m[1], m[2]] as const,
  ),
]);

const API_KEY = 'TEST-TD-KEY';
const clock: Clock = { now: () => new Date('2026-12-19T23:30:00.000Z') };
const ok = (json: unknown): FetchJsonResult => ({ ok: true, status: 200, json });

function setup(routes: Readonly<Record<string, FetchJsonResult>>, apiKey = API_KEY) {
  const fetchJson = vi.fn<typeof FetchJson>(
    async (url) =>
      routes[new URL(String(url)).pathname.slice(1)] ?? {
        ok: false,
        error: 'NOT_FOUND',
        status: 404,
      },
  );
  const provider = createTwelveDataProvider({
    apiKey,
    clock,
    exchangeCodes: EXCHANGE_CODES,
    fetchJson,
  });
  const urls = () => fetchJson.mock.calls.map(([url]) => new URL(String(url)));
  return { provider, fetchJson, urls };
}

const listing = (
  providerSymbol: string,
  currency = 'USD',
  exchangeMic = 'XNAS',
): ProviderListingRef => ({
  listingId: 'l-1',
  providerId: 'twelve_data',
  providerSymbol,
  exchangeMic,
  tradingCurrency: currencyCode(currency),
});

const value = (dec: { toFixed(): string } | null | undefined) => dec?.toFixed() ?? null;

describe('Twelve Data – keresés (symbol_search)', () => {
  it('„SAP”: 30 sorból 12 jelölt MIC-kel és pénznemmel – köztük a budapesti (XBUD, HUF) és a xetrás jegyzés', async () => {
    const { provider, urls } = setup({ symbol_search: ok(fixture('symbol-search-sap')) });

    const result = await provider.search('SAP');

    expect(urls()[0]?.searchParams.get('symbol')).toBe('SAP');
    expect(
      result.ok &&
        result.data.map(
          (c) => `${c.exchangeMic}:${c.symbol}:${c.tradingCurrency}:${c.instrumentType}`,
        ),
    ).toEqual([
      'XETR:SAP:EUR:stock',
      'XNYS:SAP:USD:stock',
      'XTSE:SAP:CAD:stock',
      'XBUD:SAP:HUF:stock',
      'XFRA:SAP:EUR:stock',
      'XWBO:SAP:EUR:stock',
      'XSWX:SAP:CHF:stock',
      'XWAR:SAP:PLN:stock',
      'XFRA:SAP0:EUR:stock',
      'XFRA:SAP1:EUR:stock',
      'XFRA:SAPA:EUR:stock',
      'XLON:SAPE:EUR:etf',
    ]);
    expect(result.ok && result.data[0]?.providerSymbol).toBe('SAP:XETR');
    expect(result.ok && result.provenance).toMatchObject({
      providerId: 'twelve_data',
      quality: 'B',
    });
  });

  it('a szegmens-MIC (XNGS) a belső XNAS-ra képeződik, de a szolgáltatói szimbólum megtartja', async () => {
    const result = await setup({
      symbol_search: ok({
        data: [
          {
            symbol: 'AAPL',
            instrument_name: 'Apple Inc',
            mic_code: 'XNGS',
            instrument_type: 'Common Stock',
            currency: 'USD',
          },
        ],
        status: 'ok',
      }),
    }).provider.search('AAPL');
    expect(result.ok && result.data[0]).toMatchObject({
      exchangeMic: 'XNAS',
      providerSymbol: 'AAPL:XNGS',
    });
  });
});

describe('Twelve Data – árfolyam és idősor', () => {
  it('quote AAPL:XNGS: a symbol és a mic_code külön paraméter; ár szövegből pontos decimálisként', async () => {
    const { provider, urls } = setup({ quote: ok(fixture('quote-aapl')) });

    const result = await provider.getLatestQuote(listing('AAPL:XNGS'));

    expect(urls()[0]?.searchParams.get('symbol')).toBe('AAPL');
    expect(urls()[0]?.searchParams.get('mic_code')).toBe('XNGS');
    expect(urls()[0]?.searchParams.get('apikey')).toBe(API_KEY);
    expect(
      result.ok && [
        value(result.data.price),
        value(result.data.previousClose),
        result.data.currency,
      ],
    ).toEqual(['337.76001', '328.73001', 'USD']);
    expect(result.ok && result.data.quoteTime).toBe('2026-12-18T20:59:00.000Z');
  });

  it('mic nélküli szolgáltatói szimbólum (USA, pl. AAPL): csak a symbol megy, a válasz mic-je nem kötött', async () => {
    const { provider, urls } = setup({ quote: ok(fixture('quote-aapl')) });
    const result = await provider.getLatestQuote(listing('AAPL'));
    expect(urls()[0]?.searchParams.get('symbol')).toBe('AAPL');
    expect(urls()[0]?.searchParams.has('mic_code')).toBe(false);
    expect(result.ok).toBe(true);
  });

  it('a jegyzéstől eltérő pénznem vagy listing → INVALID_RESPONSE', async () => {
    const currency = await setup({ quote: ok(fixture('quote-aapl')) }).provider.getLatestQuote(
      listing('AAPL:XNGS', 'EUR'),
    );
    expect(!currency.ok && currency.error.code).toBe('INVALID_RESPONSE');
    const other = await setup({ quote: ok(fixture('quote-aapl')) }).provider.getLatestQuote(
      listing('AAPL:XNYS'),
    );
    expect(!other.ok && other.error.code).toBe('INVALID_RESPONSE');
  });

  it('napi idősor (demo AAPL): időrendben, a tartományra szűrve; heti → UNSUPPORTED', async () => {
    const { provider, urls } = setup({ time_series: ok(fixture('time-series-aapl-demo')) });

    const result = await provider.getHistoricalPrices(listing('AAPL:XNGS'), {
      from: '2026-12-15',
      to: '2026-12-18',
      interval: '1d',
    });

    expect(urls()[0]?.searchParams.get('interval')).toBe('1day');
    expect(urls()[0]?.searchParams.get('start_date')).toBe('2026-12-15');
    expect(result.ok && result.data.map((bar) => bar.date)).toEqual([
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
    ]);
    expect(result.ok && value(result.data.at(-1)?.close)).toBe('337.76001');

    const weekly = await provider.getHistoricalPrices(listing('AAPL:XNGS'), {
      from: '2026-01-01',
      to: '2026-12-31',
      interval: '1wk',
    });
    expect(!weekly.ok && weekly.error.code).toBe('UNSUPPORTED');
  });
});

describe('Twelve Data – hibák', () => {
  it('a csomag-korlát hibatörzse („Grow or Venture plan”) 200-zal → UNSUPPORTED', async () => {
    const result = await setup({
      time_series: ok(fixture('error-grow-plan')),
    }).provider.getHistoricalPrices(listing('SAP:XETR', 'EUR', 'XETR'), {
      from: '2026-12-01',
      to: '2026-12-18',
      interval: '1d',
    });
    expect(!result.ok && result.error.code).toBe('UNSUPPORTED');
  });

  it('classifyTdError', () => {
    expect(classifyTdError(429, 'You have run out of API credits')).toBe('RATE_LIMITED');
    expect(
      classifyTdError(404, 'This symbol is available starting with the Grow or Venture plan.'),
    ).toBe('UNSUPPORTED');
    expect(classifyTdError(400, '**symbol** not found')).toBe('NOT_FOUND');
    expect(classifyTdError(401, 'invalid api key')).toBe('UPSTREAM_ERROR');
  });

  it('kulcs nélkül, rossz szolgáltatói szimbólummal és rossz tartománnyal UNSUPPORTED, HTTP nélkül', async () => {
    const noKey = setup({}, ' ');
    expect(await noKey.provider.search('SAP')).toMatchObject({
      ok: false,
      error: { code: 'UNSUPPORTED' },
    });
    const { provider, fetchJson } = setup({});
    expect(await provider.getLatestQuote(listing('AAPL:'))).toMatchObject({
      ok: false,
      error: { code: 'UNSUPPORTED' },
    });
    expect(
      await provider.getHistoricalPrices(listing('AAPL:XNGS'), {
        from: '2026-12-31',
        to: '2026-01-01',
        interval: '1d',
      }),
    ).toMatchObject({ ok: false, error: { code: 'UNSUPPORTED' } });
    expect(await provider.search('')).toMatchObject({ ok: false, error: { code: 'UNSUPPORTED' } });
    expect(noKey.fetchJson).not.toHaveBeenCalled();
    expect(fetchJson).not.toHaveBeenCalled();
  });

  it('HTTP-hiba és rossz séma leképezése; a kulcs nincs a hibában', async () => {
    const timeout = await setup({ quote: { ok: false, error: 'TIMEOUT' } }).provider.getLatestQuote(
      listing('AAPL:XNGS'),
    );
    expect(!timeout.ok && timeout.error.code).toBe('TIMEOUT');
    expect(JSON.stringify(timeout)).not.toContain(API_KEY);
    for (const path of ['symbol_search', 'quote', 'time_series']) {
      const { provider } = setup({ [path]: ok({ unexpected: true }) });
      const result =
        path === 'symbol_search'
          ? await provider.search('SAP')
          : path === 'quote'
            ? await provider.getLatestQuote(listing('AAPL:XNGS'))
            : await provider.getHistoricalPrices(listing('AAPL:XNGS'), {
                from: '2026-01-01',
                to: '2026-12-31',
                interval: '1d',
              });
      expect(!result.ok && result.error.code, path).toBe('INVALID_RESPONSE');
    }
  });

  it('szolgáltatói szimbólum oda-vissza', () => {
    expect(toProviderSymbol('SAP', 'XETR')).toBe('SAP:XETR');
    expect(fromProviderSymbol('BRK.B:XNYS')).toEqual({ symbol: 'BRK.B', micCode: 'XNYS' });
    expect(fromProviderSymbol('AAPL')).toBeNull();
    expect(fromProviderSymbol(':XNYS')).toBeNull();
    expect(fromProviderSymbol('AAPL:')).toBeNull();
  });
});
