import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { MetricTableView, MetricView } from '@/application/dto/stock-analysis-view-model';
import { StockCashFlow } from './stock-cash-flow';

function metric(overrides: Partial<MetricView>): MetricView {
  return {
    id: 'x',
    labelHu: 'x',
    formula: null,
    value: null,
    unit: 'money',
    currency: 'USD',
    status: 'derived',
    reasonHu: null,
    reason: null,
    context: null,
    warnings: [],
    inputs: [],
    basisHu: null,
    provenance: null,
    fxNotes: [],
    ...overrides,
  };
}
const row = (
  id: string,
  labelHu: string,
  value: string | null,
  extra: Partial<MetricView> = {},
) => ({
  id,
  labelHu,
  unit: (extra.unit ?? 'money') as MetricView['unit'],
  cells: [metric({ value, ...extra })],
});

function table(periodType: 'FY' | 'Q'): MetricTableView {
  return {
    periodType,
    provenance: null,
    emptyReasonHu: null,
    columns: [
      {
        key: 'c1',
        labelHu: periodType === 'FY' ? 'FY 2025' : '2026 Q1',
        periodType,
        fiscalPeriod: periodType === 'FY' ? 'FY' : 'Q1',
        fiscalYear: 2026,
        endDate: '2025-12-27',
        currency: 'USD',
        accountingStandard: 'US_GAAP',
        isRestated: false,
      },
    ],
    rows: [
      row('operating_cash_flow', 'Működési cash flow (OCF)', '160', { status: 'actual' }),
      row('capex', 'Beruházás (CapEx)', '40'),
      row('free_cash_flow', 'Szabad cash flow (FCF)', '120'),
      row('fcf_margin', 'FCF-árrés', '0.12', { unit: 'ratio' }),
      row('fcf_after_dividend_and_debt', 'FCF osztalék és adósságtörlesztés után', '40', {
        warnings: [
          { code: 'GROSS_DEBT_REPAYMENT', messageHu: 'A bruttó adósságtörlesztést vontuk le.' },
        ],
      }),
    ],
  };
}

const FCF_YIELD = metric({
  id: 'fcf_yield',
  labelHu: 'FCF-hozam',
  unit: 'ratio',
  value: '0.0545',
  basisHu: 'FY 2025 (TTM nem számolható)',
});
const rowEl = (id: string) => document.querySelector(`[data-row="${id}"]`) as HTMLElement;

describe('StockCashFlow', () => {
  it('grafikon, táblázat (FCF-árrés %), FCF-hozam kártya az alappal, S-24 magyarázat; háromféle időszak', () => {
    render(
      <StockCashFlow table={table('FY')} fcfYield={FCF_YIELD} basePath="/stocks/abc/cash-flow" />,
    );
    expect(screen.getByText('Működési cash flow, CapEx és szabad cash flow')).toBeInTheDocument();
    expect(rowEl('free_cash_flow')).toHaveTextContent('120');
    expect(rowEl('fcf_margin')).toHaveTextContent('12,00%');
    const card = document.querySelector('[data-metric="fcf_yield"]') as HTMLElement;
    expect(card).toHaveTextContent('5,45%');
    expect(card).toHaveTextContent('Alap: FY 2025 (TTM nem számolható)');
    expect(screen.getByText(/S-24, egyszerűsített/)).toBeInTheDocument();
    expect(screen.queryByTestId('ytd-note')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'TTM' })).toHaveAttribute(
      'href',
      '/stocks/abc/cash-flow?period=TTM',
    );
  });

  it('negyedéves nézet: magyarázat a halmozott (YTD) közlésről', () => {
    render(
      <StockCashFlow table={table('Q')} fcfYield={FCF_YIELD} basePath="/stocks/abc/cash-flow" />,
    );
    expect(screen.getByTestId('ytd-note')).toHaveTextContent('az év elejétől halmozva');
  });

  it('nincs oszlop → üres állapot; az FCF-hozam kártya hiányzó állapotban is az okot mutatja', () => {
    render(
      <StockCashFlow
        table={{
          ...table('FY'),
          columns: [],
          rows: [],
          emptyReasonHu: 'A forrás nem közöl éves kimutatást ehhez a részvényhez.',
        }}
        fcfYield={metric({
          id: 'fcf_yield',
          labelHu: 'FCF-hozam',
          unit: 'ratio',
          status: 'missing',
          reasonHu: 'Hiányzó bemenet: Szabad cash flow (FCF).',
        })}
        basePath="/stocks/abc/cash-flow"
      />,
    );
    expect(
      screen.getByText('A forrás nem közöl éves kimutatást ehhez a részvényhez.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Hiányzó bemenet: Szabad cash flow (FCF).')).toBeInTheDocument();
  });
});
