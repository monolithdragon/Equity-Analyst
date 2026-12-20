import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { Clock } from '@/application/ports/clock';
import type { ProviderInstrumentRef } from '@/application/ports/provider-refs';
import type { fetchJson as FetchJson, FetchJsonResult } from '@/infrastructure/http/fetch-json';
import {
  createSecEdgarStatementsProvider,
  createSecTickerDirectory,
  secComparableName,
  toSecTicker,
} from './adapter';
import { padCik } from './client';

/**
 * A fixture-ök a SEC valódi válaszai (2026-12-19), szűrve: csak a `shared/xbrl-line-mapping.ts` címkéi maradtak meg
 * (AAPL-nél a 2024-01-01 óta beadott bejelentésekkel), az értékek változatlanok. Az elvárt számok
 * független forrásból: AAPL – FMP `income-statement`; SAP – Alpha Vantage `INCOME_STATEMENT` (T-06-01).
 */
const FIXTURES = join(process.cwd(), 'src/infrastructure/providers/sec-edgar/__fixtures__');
const fixture = (name: string): unknown =>
  JSON.parse(readFileSync(join(FIXTURES, `${name}.json`), 'utf8'));

const USER_AGENT = 'EquityAnalyst test@example.test';
let now = new Date('2026-12-19T19:00:00.000Z');
const clock: Clock = { now: () => now };
const ok = (json: unknown): FetchJsonResult => ({ ok: true, status: 200, json });

const cikRef = (identifier: string): ProviderInstrumentRef => ({
  instrumentId: 'i-1',
  providerId: 'sec_edgar',
  identifierType: 'CIK',
  identifier,
});

function statementsSetup(response: FetchJsonResult, userAgent = USER_AGENT) {
  const fetchJson = vi.fn<typeof FetchJson>(async () => response);
  const provider = createSecEdgarStatementsProvider({ userAgent, clock, fetchJson });
  return { provider, fetchJson };
}

const value = (dec: { toFixed(): string } | null | undefined) => dec?.toFixed() ?? null;

describe('SEC EDGAR – Apple (US GAAP, 10-K / 10-Q)', () => {
  it('éves és negyedéves időszakok helyes pénzügyi évvel és negyedévvel', async () => {
    const { provider, fetchJson } = statementsSetup(ok(fixture('companyfacts-aapl')));

    const result = await provider.getStatements(cikRef('320193'), {
      periodTypes: ['FY', 'Q'],
      limit: 3,
    });

    expect(String(fetchJson.mock.calls[0]?.[0])).toBe(
      'https://data.sec.gov/api/xbrl/companyfacts/CIK0000320193.json',
    );
    expect(fetchJson.mock.calls[0]?.[1]?.init?.headers).toEqual({
      'User-Agent': USER_AGENT,
      Accept: 'application/json',
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(
      result.data.periods.map(
        (p) => `${p.period.fiscalYear} ${p.period.fiscalPeriod} ${p.period.endDate}`,
      ),
    ).toEqual([
      '2026 FY 2026-09-26',
      '2026 Q3 2026-06-27',
      '2026 Q2 2026-03-28',
      '2026 Q1 2025-12-27',
      '2025 FY 2025-09-27',
      '2024 FY 2024-09-28',
    ]);
    expect(result.provenance).toMatchObject({
      providerId: 'sec_edgar',
      quality: 'A',
      delay: 'periodic',
    });
    expect(result.provenance.sourceRef).toBe(
      'https://data.sec.gov/api/xbrl/companyfacts/CIK0000320193.json',
    );
  });

  it('FY2026: az értékek egyeznek az FMP független adataival', async () => {
    const { provider } = statementsSetup(ok(fixture('companyfacts-aapl')));
    const result = await provider.getStatements(cikRef('0000320193'), {
      periodTypes: ['FY'],
      limit: 1,
    });
    const fy = result.ok ? result.data.periods[0] : undefined;

    expect(fy?.currency).toBe('USD');
    expect(fy?.accountingStandard).toBe('US_GAAP');
    expect(fy?.period).toEqual({
      type: 'FY',
      fiscalPeriod: 'FY',
      fiscalYear: 2026,
      startDate: '2025-09-28',
      endDate: '2026-09-26',
    });
    expect(value(fy?.incomeStatement.revenue)).toBe('478834000000');
    expect(value(fy?.incomeStatement.cost_of_revenue)).toBe('245232000000');
    expect(value(fy?.incomeStatement.operating_income)).toBe('158063000000');
    expect(value(fy?.incomeStatement.net_income)).toBe('132175000000');
    expect(value(fy?.incomeStatement.eps_diluted)).toBe('8.98');
    expect(value(fy?.balanceSheet.total_assets)).toBe('404548000000');
    expect(value(fy?.cashFlow.operating_cash_flow)).toBe('145097000000');
    // Kiáramlások pozitív nagyságként:
    expect(value(fy?.cashFlow.capital_expenditure)).toBe('9041000000');
    expect(value(fy?.cashFlow.dividends_paid)).toBe('15721000000');
    expect(fy?.lineSources.revenue).toBe(
      'us-gaap:RevenueFromContractWithCustomerExcludingAssessedTax',
    );
    expect(fy?.lineSources.cost_of_revenue).toBe('us-gaap:CostOfGoodsAndServicesSold');
    expect(fy?.sourceRef).toBe('0000320193-26-000026');
  });

  it('negyedév: a Q1 cash flow-ja megvan (3 hó = halmozott), a Q2-é nem (a 10-Q csak 6 hónapot közöl)', async () => {
    const { provider } = statementsSetup(ok(fixture('companyfacts-aapl')));
    const result = await provider.getStatements(cikRef('320193'), { periodTypes: ['Q'], limit: 3 });
    const byPeriod = new Map(
      result.ok ? result.data.periods.map((p) => [p.period.fiscalPeriod, p]) : [],
    );

    expect(value(byPeriod.get('Q1')?.incomeStatement.revenue)).toBe('143756000000');
    expect(value(byPeriod.get('Q1')?.incomeStatement.eps_diluted)).toBe('2.84');
    expect(value(byPeriod.get('Q1')?.balanceSheet.total_assets)).toBe('379297000000');
    expect(value(byPeriod.get('Q1')?.cashFlow.operating_cash_flow)).toBe('53925000000');
    expect(byPeriod.get('Q2')?.cashFlow.operating_cash_flow).toBeNull();
  });
});

describe('SEC EDGAR – SAP (IFRS, 20-F, EUR)', () => {
  it('FY2025: EUR, IFRS; az árbevétel és az önköltség egyezik az Alpha Vantage-dzsel', async () => {
    const { provider } = statementsSetup(ok(fixture('companyfacts-sap')));
    const result = await provider.getStatements(cikRef('1000184'), {
      periodTypes: ['FY', 'Q'],
      limit: 10,
    });
    const fy = result.ok ? result.data.periods[0] : undefined;

    expect(result.ok && result.data.periods.every((p) => p.period.type === 'FY')).toBe(true);
    expect(fy?.period.fiscalYear).toBe(2025);
    expect(fy?.currency).toBe('EUR');
    expect(fy?.accountingStandard).toBe('IFRS');
    expect(value(fy?.incomeStatement.revenue)).toBe('36800000000');
    expect(value(fy?.incomeStatement.cost_of_revenue)).toBe('9986000000');
    // A ProfitLoss a kisebbségi részesedéssel együtt; az AV 7161 M = a tulajdonosokra jutó rész.
    expect(value(fy?.incomeStatement.net_income)).toBe('7326000000');
    expect(value(fy?.incomeStatement.eps_diluted)).toBe('6.1');
    expect(value(fy?.cashFlow.dividends_paid)).toBe('2743000000');
    expect(fy?.lineSources.capital_expenditure).toBe(
      'ifrs-full:PurchaseOfPropertyPlantAndEquipmentIntangibleAssetsOtherThanGoodwillInvestmentPropertyAndOtherNoncurrentAssets',
    );
  });

  it('időszaktípusonként és fordulónaponként egy időszak (a tárolási kulcs egyedi – T-06-17 élő hiba)', async () => {
    const { provider } = statementsSetup(ok(fixture('companyfacts-sap')));
    const result = await provider.getStatements(cikRef('1000184'), {
      periodTypes: ['FY', 'Q'],
      limit: 40,
    });
    const keys = result.ok
      ? result.data.periods.map((p) => `${p.period.type}|${p.period.endDate}`)
      : [];
    expect(keys.length).toBeGreaterThan(0);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('FY2017: a későbbi bejelentés módosította (isRestated); a 20-F USD-s kényelmi átszámítása kimarad', async () => {
    const { provider } = statementsSetup(ok(fixture('companyfacts-sap')));
    const result = await provider.getStatements(cikRef('1000184'), {
      periodTypes: ['FY'],
      limit: 40,
    });
    const fy2017 = result.ok
      ? result.data.periods.find((p) => p.period.fiscalYear === 2017)
      : undefined;

    expect(fy2017?.currency).toBe('EUR');
    expect(value(fy2017?.incomeStatement.revenue)).toBe('23461000000');
    expect(value(fy2017?.incomeStatement.net_income)).toBe('4046000000');
    expect(fy2017?.isRestated).toBe(true);
  });
});

describe('SEC EDGAR – hibák és bemenet', () => {
  it('403 → UPSTREAM_ERROR a SEC_USER_AGENT-re utaló üzenettel', async () => {
    const { provider } = statementsSetup({ ok: false, error: 'UPSTREAM_ERROR', status: 403 });
    const result = await provider.getStatements(cikRef('320193'), {
      periodTypes: ['FY'],
      limit: 1,
    });
    expect(!result.ok && result.error).toEqual({
      providerId: 'sec_edgar',
      code: 'UPSTREAM_ERROR',
      message: 'SEC returned 403 – check SEC_USER_AGENT',
      httpStatus: 403,
    });
  });

  it.each([
    [{ ok: false, error: 'NOT_FOUND', status: 404 }, 'NOT_FOUND'],
    [{ ok: false, error: 'RATE_LIMITED', status: 429 }, 'RATE_LIMITED'],
    [{ ok: false, error: 'TIMEOUT' }, 'TIMEOUT'],
    [{ ok: true, status: 200, json: { cik: 1, facts: {} } }, 'INVALID_RESPONSE'],
    [{ ok: true, status: 200, json: { cik: 1, entityName: 'X', facts: {} } }, 'NOT_FOUND'],
  ] satisfies [FetchJsonResult, string][])('%j → %s', async (response, code) => {
    const { provider } = statementsSetup(response);
    const result = await provider.getStatements(cikRef('320193'), {
      periodTypes: ['FY'],
      limit: 1,
    });
    expect(!result.ok && result.error.code).toBe(code);
  });

  it.each([
    ['nincs User-Agent', '  ', cikRef('320193'), { periodTypes: ['FY'] as const, limit: 1 }],
    [
      'nem CIK-hivatkozás',
      USER_AGENT,
      { ...cikRef('320193'), identifierType: 'ISIN' as const },
      { periodTypes: ['FY'] as const, limit: 1 },
    ],
    ['érvénytelen CIK', USER_AGENT, cikRef('abc'), { periodTypes: ['FY'] as const, limit: 1 }],
    [
      'csak TTM/H kérés',
      USER_AGENT,
      cikRef('320193'),
      { periodTypes: ['TTM', 'H'] as const, limit: 1 },
    ],
    ['érvénytelen limit', USER_AGENT, cikRef('320193'), { periodTypes: ['FY'] as const, limit: 0 }],
  ])('%s → UNSUPPORTED, nincs HTTP-hívás', async (_case, userAgent, ref, request) => {
    const { provider, fetchJson } = statementsSetup(ok({}), userAgent);
    const result = await provider.getStatements(ref, request);
    expect(!result.ok && result.error.code).toBe('UNSUPPORTED');
    expect(fetchJson).not.toHaveBeenCalled();
  });
});

describe('SEC tickerkönyvtár (ticker → CIK)', () => {
  const EXCHANGES = new Map([
    ['Nasdaq', 'XNAS'],
    ['NYSE', 'XNYS'],
  ]);

  function directorySetup(
    response: FetchJsonResult = ok(fixture('company-tickers-exchange')),
    userAgent = USER_AGENT,
  ) {
    const fetchJson = vi.fn<typeof FetchJson>(async () => response);
    const directory = createSecTickerDirectory({
      userAgent,
      clock,
      fetchJson,
      exchangeCodes: EXCHANGES,
    });
    return { directory, fetchJson };
  }

  it('AAPL → 0000320193, Nasdaq → XNAS', async () => {
    const { directory, fetchJson } = directorySetup();
    const result = await directory.findByTicker('aapl');
    expect(result.ok && result.data).toEqual({
      name: 'Apple Inc.',
      ticker: 'AAPL',
      cik: '0000320193',
      exchangeMic: 'XNAS',
    });
    expect(String(fetchJson.mock.calls[0]?.[0])).toBe(
      'https://www.sec.gov/files/company_tickers_exchange.json',
    );
    expect(fetchJson.mock.calls[0]?.[1]?.init?.headers).toMatchObject({ 'User-Agent': USER_AGENT });
  });

  it('a részvényosztály pontja kötőjellé alakul (BRK.B → BRK-B); a 20-F-es SAP is megtalálható', async () => {
    const { directory } = directorySetup();
    expect((await directory.findByTicker('BRK.B')).ok).toBe(true);
    const sap = await directory.findByTicker('SAP');
    expect(sap.ok && sap.data).toMatchObject({ cik: '0001000184', exchangeMic: 'XNYS' });
  });

  it('tőzsde nélküli ticker → exchangeMic null; ismeretlen ticker → NOT_FOUND', async () => {
    const { directory } = directorySetup();
    const core = await directory.findByTicker('CORE');
    expect(core.ok && core.data.exchangeMic).toBeNull();
    expect((await directory.findByTicker('OTPBF')).ok).toBe(false);
  });

  it('a listát 24 órán át a memóriából szolgálja ki, utána újra letölti', async () => {
    const { directory, fetchJson } = directorySetup();
    await directory.findByTicker('AAPL');
    await directory.findByTicker('MSFT');
    expect(fetchJson).toHaveBeenCalledTimes(1);
    now = new Date('2026-12-20T19:00:01.000Z');
    await directory.findByTicker('AAPL');
    expect(fetchJson).toHaveBeenCalledTimes(2);
    now = new Date('2026-12-19T19:00:00.000Z');
  });

  it('hivatalos név → CIK: a GLEIF „SAP SE” neve a 20-F-es SAP-ot adja (kis/nagybetű, írásjel nem számít)', async () => {
    const { directory } = directorySetup();
    const sap = await directory.findByLegalName('SAP SE');
    expect(sap.ok && sap.data).toMatchObject({ cik: '0001000184', ticker: 'SAP' });
    expect((await directory.findByLegalName('sap se.')).ok).toBe(true);
    // A SEC név végi „/” (és államkód) jele leválik.
    const toyota = await directory.findByLegalName('Toyota Motor Corp');
    expect(toyota.ok && toyota.data.cik).toBe('0001094517');
  });

  it('hivatalos név: csak pontos egyezés; a jogi forma NEM hagyható el; több CIK azonos névvel → NOT_FOUND', async () => {
    const { directory } = directorySetup();
    expect(await directory.findByLegalName('SAP')).toMatchObject({
      ok: false,
      error: { code: 'NOT_FOUND' },
    });
    expect((await directory.findByLegalName('Allianz SE')).ok).toBe(false);

    const ambiguous = directorySetup(
      ok({
        fields: ['cik', 'name', 'ticker', 'exchange'],
        data: [
          [111, 'Example Holdings SE', 'EXA', 'NYSE'],
          [111, 'Example Holdings SE', 'EXB', 'NYSE'],
          [222, 'Twin Corp', 'TWA', 'NYSE'],
          [333, 'TWIN CORP/DE', 'TWB', 'Nasdaq'],
        ],
      }),
    );
    const sameCik = await ambiguous.directory.findByLegalName('Example Holdings SE');
    expect(sameCik.ok && sameCik.data).toMatchObject({ cik: '0000000111', ticker: 'EXA' });
    expect(await ambiguous.directory.findByLegalName('Twin Corp')).toMatchObject({
      ok: false,
      error: { code: 'NOT_FOUND', message: 'legal name is ambiguous in SEC list' },
    });
  });

  it('hivatalos név: User-Agent nélkül és üres névvel UNSUPPORTED, HTTP nélkül', async () => {
    const noAgent = directorySetup(undefined, '');
    expect(await noAgent.directory.findByLegalName('SAP SE')).toMatchObject({
      ok: false,
      error: { code: 'UNSUPPORTED' },
    });
    const empty = directorySetup();
    expect(await empty.directory.findByLegalName(' . ')).toMatchObject({
      ok: false,
      error: { code: 'UNSUPPORTED' },
    });
    expect(noAgent.fetchJson).not.toHaveBeenCalled();
    expect(empty.fetchJson).not.toHaveBeenCalled();
  });

  it('hibák: 403, rossz séma, User-Agent nélkül, üres ticker', async () => {
    expect(
      await directorySetup({
        ok: false,
        error: 'UPSTREAM_ERROR',
        status: 403,
      }).directory.findByTicker('AAPL'),
    ).toMatchObject({
      ok: false,
      error: { code: 'UPSTREAM_ERROR', httpStatus: 403 },
    });
    expect(await directorySetup(ok({ data: [] })).directory.findByTicker('AAPL')).toMatchObject({
      ok: false,
      error: { code: 'INVALID_RESPONSE' },
    });
    const noAgent = directorySetup(undefined, '');
    expect(await noAgent.directory.findByTicker('AAPL')).toMatchObject({
      ok: false,
      error: { code: 'UNSUPPORTED' },
    });
    expect(noAgent.fetchJson).not.toHaveBeenCalled();
    expect(await directorySetup().directory.findByTicker('   ')).toMatchObject({
      ok: false,
      error: { code: 'UNSUPPORTED' },
    });
  });
});

describe('segédfüggvények', () => {
  it.each([
    ['320193', '0000320193'],
    [320193, '0000320193'],
    ['0000320193', '0000320193'],
  ])('padCik(%j) → %s', (input, expected) => {
    expect(padCik(input)).toBe(expected);
  });

  it.each(['', 'abc', '0', '12345678901', '-5'])('padCik(%j) → null', (input) => {
    expect(padCik(input)).toBeNull();
  });

  it('secComparableName', () => {
    expect(secComparableName('TOYOTA MOTOR CORP/')).toBe('TOYOTA MOTOR CORP');
    expect(secComparableName('Berkshire Hathaway Inc/DE')).toBe('BERKSHIRE HATHAWAY INC');
    expect(secComparableName('Novo Nordisk A/S')).toBe('NOVO NORDISK A/S');
  });

  it('toSecTicker', () => {
    expect(toSecTicker(' brk.b ')).toBe('BRK-B');
    expect(toSecTicker('BF/B')).toBe('BF-B');
  });
});
