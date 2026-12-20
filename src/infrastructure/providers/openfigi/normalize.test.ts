import { describe, expect, it } from 'vitest';
import { normalizeFigiRecords } from './normalize';
import type { FigiRecord } from './schemas';

const CODES = new Map([
  ['GY', 'XETR'],
  ['SE', 'XSWX'],
  ['SW', 'XSWX'],
  ['HB', 'XBUD'],
]);

const record = (overrides: Partial<FigiRecord> = {}): FigiRecord => ({
  figi: 'BBG000BG7GX2',
  name: 'SAP SE',
  ticker: 'SAP',
  exchCode: 'GY',
  compositeFIGI: 'BBG000BG7DY8',
  securityType: 'Common Stock',
  marketSector: 'Equity',
  shareClassFIGI: 'BBG001S6RK27',
  ...overrides,
});

const normalize = (records: FigiRecord[]) =>
  normalizeFigiRecords(records, { exchangeCodes: CODES, isin: null });

describe('normalizeFigiRecords', () => {
  it.each([
    ['Common Stock', 'stock'],
    ['ADR', 'stock'],
    ['GDR', 'stock'],
    ['REIT', 'stock'],
    ['ETP', 'etf'],
  ])('%s → %s', (securityType, expected) => {
    expect(normalize([record({ securityType })])[0]?.instrumentType).toBe(expected);
  });

  it.each([['SINGLE STOCK FUTURE'], ['CEDEAR'], ['Mutual Fund'], [null]])(
    'nem kezelt típus (%s) kimarad',
    (securityType) => {
      expect(normalize([record({ securityType })])).toEqual([]);
    },
  );

  it('le nem képezhető vagy hiányzó tőzsdekód, illetve hiányzó/üres ticker kimarad', () => {
    expect(
      normalize([
        record({ exchCode: 'US' }),
        record({ exchCode: null }),
        record({ ticker: null }),
        record({ ticker: '  ' }),
      ]),
    ).toEqual([]);
  });

  it('ugyanaz a (MIC, ticker) pár csak egyszer (SIX: SE és SW), az első marad', () => {
    const result = normalize([
      record({ figi: 'BBG000000001', exchCode: 'SW' }),
      record({ figi: 'BBG000000002', exchCode: 'SE' }),
    ]);
    expect(result.map((c) => c.figi)).toEqual(['BBG000000001']);
  });

  it('név hiányában a ticker lesz a név; a nevet és a tickert levágja', () => {
    expect(normalize([record({ name: null, ticker: ' OTP ', exchCode: 'HB' })])[0]).toMatchObject({
      name: 'OTP',
      symbol: 'OTP',
      exchangeMic: 'XBUD',
    });
  });

  it('a pénznem mindig null; az ISIN a megadott érték', () => {
    const [candidate] = normalizeFigiRecords([record()], {
      exchangeCodes: CODES,
      isin: 'DE0007164600',
    });
    expect(candidate?.tradingCurrency).toBeNull();
    expect(candidate?.isin).toBe('DE0007164600');
  });
});
