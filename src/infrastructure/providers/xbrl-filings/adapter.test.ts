import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { Clock } from '@/application/ports/clock';
import type { ProviderInstrumentRef } from '@/application/ports/provider-refs';
import type { fetchJson as FetchJson, FetchJsonResult } from '@/infrastructure/http/fetch-json';
import { createXbrlFilingsStatementsProvider } from './adapter';

/**
 * Fixture-ök: a filings.xbrl.org valódi válaszai (2026-12-19). A bejelentéslista változatlan; az OTP 2025-ös és
 * 2024-es angol nyelvű xBRL-JSON-ja szűrt: a megfeleltetett, dimenzió nélküli tények + néhány tengelyes és nyelvi
 * tény (a kiszűrés teszteléséhez); az értékek változatlanok. Az elvárt számokat független Python-számítás adta.
 */
const FIXTURES = join(process.cwd(), 'src/infrastructure/providers/xbrl-filings/__fixtures__');
const fixture = (name: string): unknown =>
  JSON.parse(readFileSync(join(FIXTURES, `${name}.json`), 'utf8'));

const OTP_LEI = '529900W3MOO00A18X956';
const clock: Clock = { now: () => new Date('2026-12-19T21:00:00.000Z') };
const ok = (json: unknown): FetchJsonResult => ({ ok: true, status: 200, json });
const notFound: FetchJsonResult = { ok: false, error: 'NOT_FOUND', status: 404 };

const ROUTES: Readonly<Record<string, FetchJsonResult>> = {
  [`/api/entities/${OTP_LEI}/filings`]: ok(fixture('otp-filings')),
  [`/${OTP_LEI}/2025-12-31/ESEF/HU/0/${OTP_LEI}-2025-12-31-1-en.json`]: ok(fixture('otp-2025-en')),
  [`/${OTP_LEI}/2024-12-31/ESEF/HU/1/${OTP_LEI}-2024-12-31-0-en.json`]: ok(fixture('otp-2024-en')),
};

function setup(overrides: Readonly<Record<string, FetchJsonResult>> = {}, userAgent?: string) {
  const routes = { ...ROUTES, ...overrides };
  const fetchJson = vi.fn<typeof FetchJson>(
    async (url) => routes[new URL(String(url)).pathname] ?? notFound,
  );
  const provider = createXbrlFilingsStatementsProvider({ clock, fetchJson, userAgent });
  const paths = () => fetchJson.mock.calls.map(([url]) => new URL(String(url)).pathname);
  return { provider, fetchJson, paths };
}

const leiRef = (identifier = OTP_LEI): ProviderInstrumentRef => ({
  instrumentId: 'i-otp',
  providerId: 'xbrl_filings',
  identifierType: 'LEI',
  identifier,
});

const value = (dec: { toFixed(): string } | null | undefined) => dec?.toFixed() ?? null;

describe('filings.xbrl.org – OTP Bank (ESEF, IFRS, HUF)', () => {
  it('limit 2: csak a legújabb (angol) jelentést tölti le – az a tárgyévet és az előző évet is adja', async () => {
    const { provider, paths } = setup();

    const result = await provider.getStatements(leiRef(), { periodTypes: ['FY'], limit: 2 });

    expect(paths()).toEqual([
      `/api/entities/${OTP_LEI}/filings`,
      `/${OTP_LEI}/2025-12-31/ESEF/HU/0/${OTP_LEI}-2025-12-31-1-en.json`,
    ]);
    expect(result.ok && result.data.periods.map((p) => p.period.endDate)).toEqual([
      '2025-12-31',
      '2024-12-31',
    ]);
  });

  it('FY2025: banki szerkezet (árbevétel nincs), HUF, IFRS; a mérlegegyenlet pontosan teljesül', async () => {
    const { provider } = setup();
    const result = await provider.getStatements(leiRef(), { periodTypes: ['FY'], limit: 2 });
    const fy = result.ok ? result.data.periods[0] : undefined;

    expect(fy?.period).toEqual({
      type: 'FY',
      fiscalPeriod: 'FY',
      fiscalYear: 2025,
      startDate: '2025-01-01',
      endDate: '2025-12-31',
    });
    expect(fy?.currency).toBe('HUF');
    expect(fy?.accountingStandard).toBe('IFRS');
    expect(fy?.incomeStatement.revenue).toBeNull();
    expect(value(fy?.incomeStatement.net_income)).toBe('1146325000000');
    expect(value(fy?.incomeStatement.net_income_attributable_parent)).toBe('1140698000000');
    expect(value(fy?.incomeStatement.eps_basic)).toBe('4435');
    expect(value(fy?.incomeStatement.eps_diluted)).toBe('4434');
    expect(value(fy?.incomeStatement.interest_expense)).toBe('1408608000000');
    expect(value(fy?.cashFlow.operating_cash_flow)).toBe('513340000000');
    expect(value(fy?.cashFlow.dividends_paid)).toBe('255916000000');

    const assets = fy?.balanceSheet.total_assets;
    const liabilities = fy?.balanceSheet.total_liabilities;
    const equity = fy?.balanceSheet.total_equity;
    expect(value(assets)).toBe('45427144000000');
    expect(assets && liabilities && equity && liabilities.plus(equity).equals(assets)).toBe(true);

    expect(fy?.sourceRef).toBe('94df576ca42235f58954a3c38e2a7cfd1b530a328a2b917f7256816dd5f12d4d');
    expect(fy?.filedAt).toBe('2026-04-17');
    expect(fy?.lineSources.net_income).toBe('ifrs-full:ProfitLoss');
    expect(result.ok && result.provenance).toEqual({
      providerId: 'xbrl_filings',
      sourceRef: `https://filings.xbrl.org/api/entities/${OTP_LEI}/filings`,
      fetchedAt: '2026-12-19T21:00:00.000Z',
      asOf: '2026-04-17',
      delay: 'periodic',
      quality: 'A',
    });
  });

  it('a befizetett adót az OTP negatívan tagolja → pozitív nagyság (kiáramlás-konvenció)', async () => {
    const { provider } = setup();
    const result = await provider.getStatements(leiRef(), { periodTypes: ['FY'], limit: 1 });
    expect(result.ok && value(result.data.periods[0]?.cashFlow.income_taxes_paid)).toBe(
      '285853000000',
    );
  });

  it('a tengelyes (tőkekomponens) tények nem írják felül a teljes saját tőkét', async () => {
    const { provider } = setup();
    const result = await provider.getStatements(leiRef(), { periodTypes: ['FY'], limit: 1 });
    expect(result.ok && value(result.data.periods[0]?.balanceSheet.total_equity)).toBe(
      '5625616000000',
    );
  });

  it('limit 3: a 2024-es jelentés is kell; a 2024-es év értékei egyeznek (nem módosított), a 2023 onnan jön', async () => {
    const { provider, paths } = setup();

    const result = await provider.getStatements(leiRef(), { periodTypes: ['FY'], limit: 3 });

    expect(paths()).toHaveLength(3);
    const periods = result.ok ? result.data.periods : [];
    expect(periods.map((p) => p.period.fiscalYear)).toEqual([2025, 2024, 2023]);
    expect(periods.every((p) => !p.isRestated)).toBe(true);
    expect(periods[1]?.sourceRef).toBe(
      '94df576ca42235f58954a3c38e2a7cfd1b530a328a2b917f7256816dd5f12d4d',
    );
    expect(periods[2]?.sourceRef).toBe(
      '67d7594f7d4aa7f73772c424c0751e2c1f97071d0b302f43e12748bacfa1aa9b',
    );
    expect(periods[2]?.filedAt).toBe('2025-04-25');
    expect(value(periods[2]?.incomeStatement.net_income)).toBe('990459000000');
    expect(value(periods[2]?.balanceSheet.total_assets)).toBe('39609144000000');
  });

  it('ha egy régebbi jelentés nem tölthető le, a meglévő évekkel tér vissza', async () => {
    const { provider } = setup({
      [`/${OTP_LEI}/2024-12-31/ESEF/HU/1/${OTP_LEI}-2024-12-31-0-en.json`]: {
        ok: false,
        error: 'TIMEOUT',
      },
    });
    const result = await provider.getStatements(leiRef(), { periodTypes: ['FY'], limit: 3 });
    expect(result.ok && result.data.periods.map((p) => p.period.fiscalYear)).toEqual([2025, 2024]);
  });

  it('a User-Agentet (ha van) minden kérésben elküldi; a nagy jelentésnél hosszabb időkorláttal', async () => {
    const { provider, fetchJson } = setup({}, 'EquityAnalyst test@example.test');
    await provider.getStatements(leiRef(), { periodTypes: ['FY'], limit: 1 });
    expect(fetchJson.mock.calls.every(([, options]) => options?.init?.headers)).toBe(true);
    expect(fetchJson.mock.calls[0]?.[1]?.init?.headers).toEqual({
      'User-Agent': 'EquityAnalyst test@example.test',
      Accept: 'application/json',
    });
    expect(fetchJson.mock.calls[0]?.[1]).toMatchObject({
      timeoutMs: 20_000,
      retryDelaysMs: [1_000],
    });
    expect(fetchJson.mock.calls[1]?.[1]?.timeoutMs).toBe(30_000);
  });
});

describe('filings.xbrl.org – hibák és bemenet', () => {
  it.each([
    ['nem LEI-hivatkozás', { ...leiRef(), identifierType: 'ISIN' as const }, ['FY'] as const, 1],
    ['érvénytelen LEI', leiRef('OTP'), ['FY'] as const, 1],
    ['csak negyedév', leiRef(), ['Q'] as const, 1],
    ['túl nagy limit', leiRef(), ['FY'] as const, 11],
  ])('%s → UNSUPPORTED, nincs HTTP-hívás', async (_case, ref, periodTypes, limit) => {
    const { provider, fetchJson } = setup();
    const result = await provider.getStatements(ref, { periodTypes, limit });
    expect(!result.ok && result.error.code).toBe('UNSUPPORTED');
    expect(fetchJson).not.toHaveBeenCalled();
  });

  it('kisbetűs LEI is elfogadott', async () => {
    const { provider } = setup();
    expect(
      (
        await provider.getStatements(leiRef(OTP_LEI.toLowerCase()), {
          periodTypes: ['FY'],
          limit: 1,
        })
      ).ok,
    ).toBe(true);
  });

  it.each([
    [
      'a lista nem érhető el',
      { [`/api/entities/${OTP_LEI}/filings`]: { ok: false, error: 'TIMEOUT' } },
      'TIMEOUT',
    ],
    [
      'a lista sémája rossz',
      { [`/api/entities/${OTP_LEI}/filings`]: ok({ items: [] }) },
      'INVALID_RESPONSE',
    ],
    [
      'nincs bejelentés (pl. német kibocsátó)',
      { [`/api/entities/${OTP_LEI}/filings`]: ok({ data: [] }) },
      'NOT_FOUND',
    ],
    [
      'a legújabb jelentés nem érhető el',
      {
        [`/${OTP_LEI}/2025-12-31/ESEF/HU/0/${OTP_LEI}-2025-12-31-1-en.json`]: {
          ok: false,
          error: 'RATE_LIMITED',
          status: 429,
        },
      },
      'RATE_LIMITED',
    ],
    [
      'a legújabb jelentés nem xBRL-JSON',
      { [`/${OTP_LEI}/2025-12-31/ESEF/HU/0/${OTP_LEI}-2025-12-31-1-en.json`]: ok({ facts: {} }) },
      'INVALID_RESPONSE',
    ],
    [
      'a jelentésben nincs kimutatás-tény',
      {
        [`/${OTP_LEI}/2025-12-31/ESEF/HU/0/${OTP_LEI}-2025-12-31-1-en.json`]: ok({
          documentInfo: { documentType: 'https://xbrl.org/2021/xbrl-json' },
          facts: {},
        }),
        [`/${OTP_LEI}/2024-12-31/ESEF/HU/1/${OTP_LEI}-2024-12-31-0-en.json`]: ok({
          documentInfo: { documentType: 'https://xbrl.org/2021/xbrl-json' },
          facts: {},
        }),
      },
      'NOT_FOUND',
    ],
  ])('%s → %s', async (_case, overrides, code) => {
    const { provider } = setup(overrides as Record<string, FetchJsonResult>);
    const result = await provider.getStatements(leiRef(), { periodTypes: ['FY'], limit: 1 });
    expect(!result.ok && result.error.code).toBe(code);
  });
});
