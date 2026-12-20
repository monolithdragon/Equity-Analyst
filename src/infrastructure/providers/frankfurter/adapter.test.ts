import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { Clock } from '@/application/ports/clock';
import { currencyCode } from '@/domain/shared/currency';
import type { fetchJson as FetchJson, FetchJsonResult } from '@/infrastructure/http/fetch-json';
import { createFrankfurterProvider } from './adapter';
import type { FrankfurterSource } from './client';

const FIXTURES = join(process.cwd(), 'src/infrastructure/providers/frankfurter/__fixtures__');
const fixture = (name: string): unknown =>
  JSON.parse(readFileSync(join(FIXTURES, `${name}.json`), 'utf8'));

const clock: Clock = { now: () => new Date('2026-12-19T17:00:00.000Z') };
const EUR = currencyCode('EUR');
const HUF = currencyCode('HUF');
const USD = currencyCode('USD');
const GBP = currencyCode('GBP');
const CHF = currencyCode('CHF');
const JPY = currencyCode('JPY');

function setup(response: FetchJsonResult, source: FrankfurterSource = 'ECB') {
  const fetchJson = vi.fn<typeof FetchJson>(async () => response);
  const provider = createFrankfurterProvider({ source, clock, fetchJson });
  const requestedUrl = () => new URL(String(fetchJson.mock.calls[0]?.[0]));
  return { provider, fetchJson, requestedUrl };
}

const ok = (json: unknown): FetchJsonResult => ({ ok: true, status: 200, json });

describe('Frankfurter-adapter – valódi válaszok (fixture)', () => {
  it('ECB, legfrissebb: 5 árfolyam pontos decimálissal és A minőségű provenance-szel', async () => {
    const { provider, requestedUrl } = setup(ok(fixture('rates-ecb-eur-latest')));

    const result = await provider.getRates(EUR, [HUF, USD, GBP, CHF, JPY]);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.map((rate) => [rate.quote, rate.rate.toFixed(), rate.rateDate])).toEqual([
      ['CHF', '0.9293', '2026-12-18'],
      ['GBP', '0.83648', '2026-12-18'],
      ['HUF', '365.7', '2026-12-18'],
      ['JPY', '172.87', '2026-12-18'],
      ['USD', '1.0704', '2026-12-18'],
    ]);
    expect(result.data.every((rate) => rate.base === 'EUR')).toBe(true);
    expect(result.provenance).toEqual({
      providerId: 'frankfurter',
      sourceRef: 'ECB',
      fetchedAt: '2026-12-19T17:00:00.000Z',
      asOf: '2026-12-18',
      delay: 'periodic',
      quality: 'A',
    });

    const url = requestedUrl();
    expect(url.origin + url.pathname).toBe('https://api.frankfurter.dev/v2/rates');
    expect(url.searchParams.get('base')).toBe('EUR');
    expect(url.searchParams.get('quotes')).toBe('HUF,USD,GBP,CHF,JPY');
    expect(url.searchParams.get('providers')).toBe('ECB');
    expect(url.searchParams.has('date')).toBe(false);
  });

  it('MNB: HUF-bázisú kis árfolyam pontosan (0.0027324), a forrás az MNB', async () => {
    const { provider, requestedUrl } = setup(ok(fixture('rates-mnb-huf-latest')), 'MNB');

    const result = await provider.getRates(HUF, [EUR, USD]);

    expect(result.ok && result.data.map((rate) => rate.rate.toFixed())).toEqual([
      '0.0027324',
      '0.002931',
    ]);
    expect(result.ok && result.provenance.sourceRef).toBe('MNB');
    expect(requestedUrl().searchParams.get('providers')).toBe('MNB');
  });

  it('hétvégi napra az előző banki nap árfolyama jön; a dátum a kérésben, az asOf a valódi nap', async () => {
    const { provider, requestedUrl } = setup(ok(fixture('rates-ecb-weekend')));

    const result = await provider.getRates(EUR, [USD], '2026-12-13');

    expect(requestedUrl().searchParams.get('date')).toBe('2026-12-13');
    expect(result.ok && result.data[0].rateDate).toBe('2026-12-11');
    expect(result.ok && result.provenance.asOf).toBe('2026-12-11');
  });

  it.each(['rates-ecb-unknown-quote', 'rates-ecb-before-start'])(
    'üres válasz (%s) → NOT_FOUND',
    async (name) => {
      const { provider } = setup(ok(fixture(name)));
      const result = await provider.getRates(EUR, [HUF]);
      expect(!result.ok && result.error.code).toBe('NOT_FOUND');
    },
  );
});

describe('Frankfurter-adapter – HTTP- és formátumhibák', () => {
  it.each([
    [{ ok: false, error: 'UPSTREAM_ERROR', status: 422 }, 'UNSUPPORTED'],
    [{ ok: false, error: 'RATE_LIMITED', status: 429 }, 'RATE_LIMITED'],
    [{ ok: false, error: 'TIMEOUT' }, 'TIMEOUT'],
    [{ ok: false, error: 'UPSTREAM_ERROR', status: 503 }, 'UPSTREAM_ERROR'],
    [{ ok: false, error: 'NETWORK_ERROR' }, 'UPSTREAM_ERROR'],
    [{ ok: false, error: 'INVALID_RESPONSE', status: 200 }, 'INVALID_RESPONSE'],
  ] satisfies [FetchJsonResult, string][])('%j → %s', async (response, code) => {
    const { provider } = setup(response);
    const result = await provider.getRates(EUR, [HUF]);
    expect(!result.ok && result.error.code).toBe(code);
    expect(!result.ok && result.error.providerId).toBe('frankfurter');
  });

  it('a sémának nem megfelelő válasz (pl. hibaobjektum 200-zal) → INVALID_RESPONSE', async () => {
    const { provider } = setup(ok({ status: 422, message: 'invalid currency: XXX' }));
    const result = await provider.getRates(EUR, [HUF]);
    expect(!result.ok && result.error.code).toBe('INVALID_RESPONSE');
  });

  it('a kevert (provider nélküli) válaszra jellemző jövőbeli dátum → INVALID_RESPONSE', async () => {
    const { provider } = setup(
      ok([{ date: '2026-12-20', base: 'EUR', quote: 'HUF', rate: 366.01 }]),
    );
    const result = await provider.getRates(EUR, [HUF]);
    expect(!result.ok && result.error).toMatchObject({
      code: 'INVALID_RESPONSE',
      message: 'rate date 2026-12-20 is in the future',
    });
  });
});

describe('Frankfurter-adapter – kérés ellenőrzése hívás előtt', () => {
  it('alegységet (GBX) nem kérdez le → UNSUPPORTED, nincs HTTP-hívás', async () => {
    const { provider, fetchJson } = setup(ok([]));
    const result = await provider.getRates(EUR, [currencyCode('GBX')]);
    expect(!result.ok && result.error.code).toBe('UNSUPPORTED');
    expect(fetchJson).not.toHaveBeenCalled();
  });

  it.each(['2026-12-20', '2026-02-30', '19-12-2026'])(
    'jövőbeli vagy érvénytelen dátum (%s) → UNSUPPORTED, nincs HTTP-hívás',
    async (date) => {
      const { provider, fetchJson } = setup(ok([]));
      const result = await provider.getRates(EUR, [HUF], date);
      expect(!result.ok && result.error.code).toBe('UNSUPPORTED');
      expect(fetchJson).not.toHaveBeenCalled();
    },
  );

  it('a bázist és az ismétlődést kiszűri a kért pénznemek közül', async () => {
    const { provider, requestedUrl } = setup(ok(fixture('rates-ecb-weekend')));
    await provider.getRates(EUR, [EUR, USD, USD], '2026-12-13');
    expect(requestedUrl().searchParams.get('quotes')).toBe('USD');
  });

  it('ha nem marad kért pénznem → UNSUPPORTED, nincs HTTP-hívás', async () => {
    const { provider, fetchJson } = setup(ok([]));
    const result = await provider.getRates(EUR, [EUR]);
    expect(!result.ok && result.error.code).toBe('UNSUPPORTED');
    expect(fetchJson).not.toHaveBeenCalled();
  });

  it('id = frankfurter', () => {
    expect(setup(ok([])).provider.id).toBe('frankfurter');
  });
});
