import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { MetricTableView, MetricView } from '@/application/dto/stock-analysis-view-model';
import { StockProfitability } from './stock-profitability';

const ROIC_FORMULA = {
  id: 'S-45' as const,
  nameHu: 'Befektetett tőke megtérülése',
  abbreviation: 'ROIC',
  descriptionHu: 'A működésbe fektetett tőke adózott üzemi megtérülése.',
  formulaText: 'roic = EBIT × (1 − t) / átlag(totalEquity + totalDebt − cash)',
};

function cell(overrides: Partial<MetricView>): MetricView {
  return {
    id: 'x',
    labelHu: 'x',
    formula: null,
    value: null,
    unit: 'ratio',
    currency: null,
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
  unit: 'ratio' as const,
  cells: [cell({ value, ...extra })],
});

function table(periodType: 'FY' | 'Q', withReturns: boolean): MetricTableView {
  return {
    periodType,
    provenance: null,
    emptyReasonHu: null,
    columns: [
      {
        key: 'FY-2025',
        labelHu: 'FY 2025',
        periodType,
        fiscalPeriod: periodType === 'FY' ? 'FY' : 'Q3',
        fiscalYear: 2025,
        endDate: '2025-12-31',
        currency: 'USD',
        accountingStandard: 'US_GAAP',
        isRestated: false,
      },
    ],
    rows: [
      ...(withReturns
        ? [
            row('roic', 'ROIC', '0.31', {
              formula: ROIC_FORMULA,
              warnings: [
                { code: 'ENDING_CAPITAL_USED', messageHu: 'Csak a záró befektetett tőke…' },
              ],
            }),
            row('roe', 'ROE', '0.1375'),
            row('roa', 'ROA', null, {
              status: 'missing',
              reasonHu: 'Hiányzó bemenet: Összes eszköz.',
            }),
          ]
        : []),
      row('gross_margin', 'Bruttó árrés', '0.4'),
      row('operating_margin', 'Üzemi árrés', '0.15'),
      row('net_margin', 'Nettó árrés', '0.11'),
    ],
  };
}

const rowEl = (id: string) => document.querySelector(`[data-row="${id}"]`) as HTMLElement;

describe('StockProfitability', () => {
  it('éves nézet: két grafikon (árrések, megtérülés), táblázat, ROIC-definíció a regiszterből', () => {
    render(<StockProfitability table={table('FY', true)} basePath="/stocks/abc/profitability" />);
    expect(screen.getAllByTestId('ratio-line-chart')).toHaveLength(2);
    expect(screen.getByText('Árrések')).toBeInTheDocument();
    expect(screen.getByText('Megtérülés')).toBeInTheDocument();
    expect(rowEl('roic')).toHaveTextContent('31,00%');
    expect(rowEl('roa')).toHaveTextContent('—');
    expect(screen.getByTestId('roic-definition')).toHaveTextContent(
      'roic = EBIT × (1 − t) / átlag(totalEquity + totalDebt − cash)',
    );
    expect(screen.getByTestId('roic-definition')).toHaveTextContent('normalizált 21%');
  });

  it('negyedéves nézet: csak árrések, magyarázattal; nincs ROIC-definíció', () => {
    render(<StockProfitability table={table('Q', false)} basePath="/stocks/abc/profitability" />);
    expect(screen.getAllByTestId('ratio-line-chart')).toHaveLength(1);
    expect(screen.getByText(/nem évesített/)).toBeInTheDocument();
    expect(screen.queryByTestId('roic-definition')).not.toBeInTheDocument();
  });

  it('nincs oszlop → üres állapot, grafikon nélkül', () => {
    render(
      <StockProfitability
        table={{
          ...table('Q', false),
          columns: [],
          rows: [],
          emptyReasonHu: 'A forrás nem közöl negyedéves adatot – az éves nézet elérhető.',
        }}
        basePath="/stocks/abc/profitability"
      />,
    );
    expect(screen.queryByTestId('ratio-line-chart')).not.toBeInTheDocument();
    expect(screen.getByText(/az éves nézet elérhető/)).toBeInTheDocument();
  });
});
