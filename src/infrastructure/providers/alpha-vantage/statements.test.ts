import { describe, expect, it } from 'vitest';
import { LINE_MAPPINGS } from '@/infrastructure/providers/shared/xbrl-line-mapping';
import { buildQueryUrl, splitSymbol } from './client';
import { classifyMessage } from './normalize';
import { AV_FIELD_MAP, normalizeAvStatements } from './statements';

const FY = { periodTypes: ['FY', 'Q'] as const, limit: 10 };
const report = (fields: Record<string, string>) => ({
  fiscalDateEnding: '2025-12-31',
  reportedCurrency: 'USD',
  ...fields,
});

describe('AV_FIELD_MAP', () => {
  it('minden kulcs a közös sorlista (xbrl-line-mapping) megfelelő kimutatásának sora', () => {
    for (const { statement, fields } of Object.values(AV_FIELD_MAP)) {
      const known = new Set(
        LINE_MAPPINGS.filter((mapping) => mapping.statement === statement).map((m) => m.line),
      );
      for (const line of Object.keys(fields))
        expect(known.has(line), `${statement}.${line}`).toBe(true);
    }
  });
});

describe('normalizeAvStatements – határesetek', () => {
  it('"None" → null; a kiáramlás negatív előjele is pozitív nagyság', () => {
    const [period] = normalizeAvStatements(
      {
        INCOME_STATEMENT: {
          annualReports: [report({ totalRevenue: '100', grossProfit: 'None' })],
          quarterlyReports: [],
        },
        CASH_FLOW: {
          annualReports: [report({ capitalExpenditures: '-25' })],
          quarterlyReports: [],
        },
      },
      FY,
      'X',
    );
    expect(period?.incomeStatement.gross_profit).toBeNull();
    expect(period?.cashFlow.capital_expenditure?.toFixed()).toBe('25');
  });

  it('más pénznemű kimutatás ugyanarra az időszakra kimarad; érvénytelen pénznem/dátum kimarad', () => {
    const periods = normalizeAvStatements(
      {
        INCOME_STATEMENT: {
          annualReports: [
            report({ totalRevenue: '100' }),
            report({ fiscalDateEnding: 'bad', totalRevenue: '1' }),
            report({ reportedCurrency: 'None', fiscalDateEnding: '2024-12-31', totalRevenue: '1' }),
          ],
          quarterlyReports: [],
        },
        BALANCE_SHEET: {
          annualReports: [report({ reportedCurrency: 'EUR', totalAssets: '999' })],
          quarterlyReports: [],
        },
      },
      FY,
      'X',
    );
    expect(periods).toHaveLength(1);
    expect(periods[0]?.balanceSheet.total_assets).toBeNull();
  });

  it('éves jelentés nélkül a negyedév nem számozható → nincs időszak; horgony nélküli időszak kimarad', () => {
    expect(
      normalizeAvStatements(
        {
          INCOME_STATEMENT: {
            annualReports: [],
            quarterlyReports: [report({ totalRevenue: '5' })],
          },
        },
        FY,
        'X',
      ),
    ).toEqual([]);
    expect(
      normalizeAvStatements(
        {
          INCOME_STATEMENT: { annualReports: [report({ grossProfit: '5' })], quarterlyReports: [] },
        },
        FY,
        'X',
      ),
    ).toEqual([]);
  });

  it('az évzáráshoz nem illeszkedő negyedév kimarad', () => {
    const periods = normalizeAvStatements(
      {
        INCOME_STATEMENT: {
          annualReports: [report({ totalRevenue: '100' })],
          quarterlyReports: [report({ fiscalDateEnding: '2026-02-28', totalRevenue: '20' })],
        },
      },
      FY,
      'X',
    );
    expect(periods.map((p) => p.period.type)).toEqual(['FY']);
  });
});

describe('kliens és üzenetek', () => {
  it.each([
    ['SAP.DEX', 'SAP', 'DEX'],
    ['0M69.LON', '0M69', 'LON'],
    ['BRK-B', 'BRK-B', null],
    ['AAPL', 'AAPL', null],
    ['SAPI11.SAO', 'SAPI11', 'SAO'],
  ])('splitSymbol(%s)', (symbol, ticker, suffix) => {
    expect(splitSymbol(symbol)).toEqual({ ticker, suffix });
  });

  it('buildQueryUrl: paraméterek + apikey', () => {
    const url = buildQueryUrl({ function: 'GLOBAL_QUOTE', symbol: 'SAP.DEX' }, 'K');
    expect(url.origin + url.pathname).toBe('https://www.alphavantage.co/query');
    expect([...url.searchParams]).toEqual([
      ['function', 'GLOBAL_QUOTE'],
      ['symbol', 'SAP.DEX'],
      ['apikey', 'K'],
    ]);
  });

  it('classifyMessage', () => {
    expect(classifyMessage({ kind: 'error', text: 'Invalid API call.' })).toBe('NOT_FOUND');
    expect(
      classifyMessage({
        kind: 'information',
        text: 'premium plans ... rate limit (25 requests per day)',
      }),
    ).toBe('RATE_LIMITED');
    expect(classifyMessage({ kind: 'information', text: 'This is a premium endpoint.' })).toBe(
      'UNSUPPORTED',
    );
    expect(classifyMessage({ kind: 'note', text: 'anything' })).toBe('RATE_LIMITED');
  });
});
