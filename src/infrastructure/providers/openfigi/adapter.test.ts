import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { Clock } from '@/application/ports/clock';
import type { fetchJson as FetchJson, FetchJsonResult } from '@/infrastructure/http/fetch-json';
import { createOpenFigiProvider } from './adapter';

const ROOT = process.cwd();
const FIXTURES = join(ROOT, 'src/infrastructure/providers/openfigi/__fixtures__');
const fixture = (name: string): unknown =>
  JSON.parse(readFileSync(join(FIXTURES, `${name}.json`), 'utf8'));

/** Az M02 migráció OpenFIGI-kódtáblája – ugyanaz az adat, amit élesben a repository tölt be. */
const EXCHANGE_CODES: ReadonlyMap<string, string> = new Map(
  [
    ...readFileSync(
      join(ROOT, 'supabase/migrations/20261219175555_market_data.sql'),
      'utf8',
    ).matchAll(/\('openfigi', '([A-Z0-9]+)', '([A-Z0-9]{4})'\)/g),
  ].map((match) => [match[1], match[2]]),
);

const clock: Clock = { now: () => new Date('2026-12-19T18:00:00.000Z') };
const ok = (json: unknown): FetchJsonResult => ({ ok: true, status: 200, json });

function setup(response: FetchJsonResult, apiKey?: string) {
  const fetchJson = vi.fn<typeof FetchJson>(async () => response);
  const provider = createOpenFigiProvider({
    clock,
    exchangeCodes: EXCHANGE_CODES,
    apiKey,
    fetchJson,
  });
  const request = () => {
    const [url, options] = fetchJson.mock.calls[0] ?? [];
    return {
      url: String(url),
      headers: options?.init?.headers as Record<string, string>,
      body: JSON.parse(String(options?.init?.body)) as unknown,
    };
  };
  return { provider, fetchJson, request };
}

describe('OpenFIGI-adapter – ISIN szerinti azonosítás (valódi válaszok)', () => {
  it('SAP (DE0007164600): 263 sorból 8 leképezhető jegyzés, mind ugyanazzal a részvényosztály-FIGI-vel', async () => {
    const { provider, request } = setup(ok(fixture('mapping-isin-sap')));

    const result = await provider.search(' de0007164600 ');

    expect(request().url).toBe('https://api.openfigi.com/v3/mapping');
    expect(request().body).toEqual([
      { idType: 'ID_ISIN', idValue: 'DE0007164600', marketSecDes: 'Equity' },
    ]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.map((c) => `${c.exchangeMic}:${c.symbol}`)).toEqual([
      'XSWX:SAP',
      'XFRA:SAP',
      'XETR:SAP',
      'XMIL:1SAP',
      'XSWX:SAPEUR',
      'XWBO:SAP',
      'XBUD:SAP',
      'XWAR:SAP',
    ]);
    expect(result.data.find((c) => c.exchangeMic === 'XETR')).toEqual({
      name: 'SAP SE',
      symbol: 'SAP',
      exchangeMic: 'XETR',
      tradingCurrency: null,
      instrumentType: 'stock',
      isin: 'DE0007164600',
      figi: 'BBG000BG7GX2',
      shareClassFigi: 'BBG001S6RK27',
      providerSymbol: 'BBG000BG7GX2',
    });
    expect(new Set(result.data.map((c) => c.shareClassFigi))).toEqual(new Set(['BBG001S6RK27']));
    expect(result.provenance).toEqual({
      providerId: 'openfigi',
      sourceRef: 'openfigi:/v3/mapping',
      fetchedAt: '2026-12-19T18:00:00.000Z',
      delay: 'periodic',
      quality: 'B',
    });
  });

  it('AAPL (US0378331005): az USA-tőzsdék és az európai jegyzések is megjelennek (14), az összevont „US” nem', async () => {
    const { provider } = setup(ok(fixture('mapping-isin-aapl')));
    const result = await provider.search('US0378331005');
    expect(result.ok && result.data).toHaveLength(14);
    expect(result.ok && result.data.map((c) => c.exchangeMic)).toEqual(
      expect.arrayContaining(['XNAS', 'XNYS', 'ARCX', 'XETR', 'XLON']),
    );
    expect(result.ok && result.data.some((c) => c.figi === 'BBG000B9XRY4')).toBe(false);
  });

  it('VWCE (IE00BK5BQT80): ETF-ként; a xetrás jegyzés az OpenFIGI-ben csak összevont kóddal van, ezért hiányzik', async () => {
    const { provider } = setup(ok(fixture('mapping-isin-vwce')));
    const result = await provider.search('IE00BK5BQT80');
    expect(result.ok && result.data.map((c) => `${c.exchangeMic}:${c.symbol}`)).toEqual([
      'XLON:VWRA',
      'XLON:VWRP',
      'XFRA:VWCE',
      'XMIL:VWCE',
      'XAMS:VWCE',
      'XSWX:VWRA',
    ]);
    expect(result.ok && result.data.every((c) => c.instrumentType === 'etf')).toBe(true);
  });

  it('ismeretlen ISIN („No identifier found.” 200-zal) → NOT_FOUND', async () => {
    const { provider } = setup(ok(fixture('mapping-isin-not-found')));
    const result = await provider.search('US0000000002');
    expect(!result.ok && result.error.code).toBe('NOT_FOUND');
  });

  it('a tétel hibája („Invalid value for idType.” 200-zal) → UPSTREAM_ERROR', async () => {
    const { provider } = setup(ok(fixture('mapping-invalid-body')));
    const result = await provider.search('US0378331005');
    expect(!result.ok && result.error).toMatchObject({
      code: 'UPSTREAM_ERROR',
      message: 'mapping job error: Invalid value for idType.',
    });
  });

  it('rossz ellenőrző számjegyű ISIN-t kulcsszóként keres', async () => {
    const { provider, request } = setup(ok(fixture('search-no-result')));
    await provider.search('US0378331006');
    expect(request().url).toBe('https://api.openfigi.com/v3/search');
  });
});

describe('OpenFIGI-adapter – kulcsszavas keresés (valódi válaszok)', () => {
  it('„SAP”: a határidős és CEDEAR-sorok kimaradnak; több tőzsde, több instrumentum (SAP SE, ADR, Saputo)', async () => {
    const { provider, request } = setup(ok(fixture('search-sap')));

    const result = await provider.search('SAP');

    expect(request().body).toEqual({ query: 'SAP', marketSecDes: 'Equity' });
    expect(result.ok && result.data).toHaveLength(11);
    expect(result.ok && result.data.every((c) => c.isin === null)).toBe(true);
    expect(result.ok && new Set(result.data.map((c) => c.name))).toEqual(
      new Set(['SAP SE', 'SAP SE-SPONSORED ADR', 'SAPUTO INC']),
    );
    expect(result.ok && result.provenance.sourceRef).toBe('openfigi:/v3/search');
  });

  it('nincs találat → NOT_FOUND (a keresési lánc így továbblép)', async () => {
    const { provider } = setup(ok(fixture('search-no-result')));
    const result = await provider.search('zzqqxxnotacompany');
    expect(!result.ok && result.error.code).toBe('NOT_FOUND');
  });
});

describe('OpenFIGI-adapter – kulcs, hibák, bemenet', () => {
  it('kulccsal a kulcs csak a fejlécbe kerül, az URL-be és a törzsbe nem', async () => {
    const { provider, request } = setup(ok(fixture('search-no-result')), 'TEST-KEY-123');
    await provider.search('SAP');
    expect(request().headers['X-OPENFIGI-APIKEY']).toBe('TEST-KEY-123');
    expect(request().url).not.toContain('TEST-KEY-123');
    expect(JSON.stringify(request().body)).not.toContain('TEST-KEY-123');
  });

  it('kulcs nélkül nincs kulcsfejléc', async () => {
    const { provider, request } = setup(ok(fixture('search-no-result')));
    await provider.search('SAP');
    expect(request().headers).toEqual({ 'Content-Type': 'application/json' });
  });

  it.each([
    [{ ok: false, error: 'RATE_LIMITED', status: 429 }, 'RATE_LIMITED'],
    [{ ok: false, error: 'UPSTREAM_ERROR', status: 401 }, 'UPSTREAM_ERROR'],
    [{ ok: false, error: 'TIMEOUT' }, 'TIMEOUT'],
    [{ ok: false, error: 'INVALID_RESPONSE', status: 200 }, 'INVALID_RESPONSE'],
  ] satisfies [FetchJsonResult, string][])('%j → %s', async (response, code) => {
    const { provider } = setup(response);
    const result = await provider.search('SAP');
    expect(!result.ok && result.error.code).toBe(code);
  });

  it.each([
    ['mapping', 'US0378331005', { data: [{ figi: 'not-a-figi' }] }],
    ['mapping', 'US0378331005', []],
    ['search', 'SAP', [{ figi: 'BBG000BG7GX2' }]],
  ])('sémának nem megfelelő %s-válasz → INVALID_RESPONSE', async (_endpoint, query, json) => {
    const { provider } = setup(ok(json));
    const result = await provider.search(query);
    expect(!result.ok && result.error.code).toBe('INVALID_RESPONSE');
  });

  it.each(['', '   ', 'x'.repeat(65)])(
    'érvénytelen keresőszó (%j) → UNSUPPORTED, nincs HTTP-hívás',
    async (query) => {
      const { provider, fetchJson } = setup(ok({ data: [] }));
      const result = await provider.search(query);
      expect(!result.ok && result.error.code).toBe('UNSUPPORTED');
      expect(fetchJson).not.toHaveBeenCalled();
    },
  );

  it('a megszakító jelet továbbadja', async () => {
    const { provider, fetchJson } = setup(ok({ data: [] }));
    const controller = new AbortController();
    await provider.search('SAP', controller.signal);
    expect(fetchJson.mock.calls[0]?.[1]?.signal).toBe(controller.signal);
  });
});
