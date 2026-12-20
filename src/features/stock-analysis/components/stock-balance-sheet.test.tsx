import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { MetricTableView, MetricView } from '@/application/dto/stock-analysis-view-model';
import { StockBalanceSheet } from './stock-balance-sheet';

function cell(overrides: Partial<MetricView>): MetricView {
  return {
    id: 'x',
    labelHu: 'x',
    formula: null,
    value: null,
    unit: 'money',
    currency: 'USD',
    status: 'actual',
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
  cells: [cell({ value, ...extra })],
});

const TABLE: MetricTableView = {
  periodType: 'FY',
  provenance: null,
  emptyReasonHu: null,
  columns: [
    {
      key: 'FY-2025',
      labelHu: 'FY 2025',
      periodType: 'FY',
      fiscalPeriod: 'FY',
      fiscalYear: 2025,
      endDate: '2025-12-31',
      currency: 'USD',
      accountingStandard: 'US_GAAP',
      isRestated: false,
    },
  ],
  rows: [
    row('total_liabilities', 'Összes kötelezettség', '1200', { status: 'derived' }),
    row('total_equity', 'Saját tőke', '800', { status: 'derived' }),
    row('net_debt', 'Nettó adósság', '-350000000', { status: 'derived' }),
    row('debt_to_equity', 'Adósság / saját tőke', null, {
      unit: 'ratio',
      status: 'not_meaningful',
      reasonHu: 'A(z) equity nem pozitív, ezért a mutató nem értelmezhető.',
    }),
  ],
};

const rowEl = (id: string) => document.querySelector(`[data-row="${id}"]`) as HTMLElement;

describe('StockBalanceSheet', () => {
  it('halmozott forrásoldal-grafikon, táblázat (negatív nettó adósság valódi mínuszjellel, N/É), magyarázat', () => {
    render(<StockBalanceSheet table={TABLE} basePath="/stocks/abc/balance-sheet" />);
    expect(screen.getByText('Forrásoldal: kötelezettségek és saját tőke')).toBeInTheDocument();
    expect(rowEl('net_debt')).toHaveTextContent('−350,00 M');
    expect(rowEl('debt_to_equity')).toHaveTextContent('N/É');
    expect(screen.getByText(/negatív értéke nettó pénzeszközt jelent/)).toBeInTheDocument();
  });

  it('nincs oszlop → üres állapot, grafikon és magyarázat nélkül', () => {
    render(
      <StockBalanceSheet
        table={{
          ...TABLE,
          columns: [],
          rows: [],
          emptyReasonHu: 'A forrás nem közöl éves kimutatást ehhez a részvényhez.',
        }}
        basePath="/stocks/abc/balance-sheet"
      />,
    );
    expect(
      screen.getByText('A forrás nem közöl éves kimutatást ehhez a részvényhez.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/nettó pénzeszközt/)).not.toBeInTheDocument();
  });
});
