import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type {
  MetricTableView,
  MetricView,
  PeriodColumnView,
} from '@/application/dto/stock-analysis-view-model';
import { StockFinancials } from './stock-financials';

const column = (labelHu: string, endDate: string, isRestated = false): PeriodColumnView => ({
  key: `FY-${endDate}`,
  labelHu,
  periodType: 'FY',
  fiscalPeriod: 'FY',
  fiscalYear: Number(endDate.slice(0, 4)),
  endDate,
  currency: 'USD',
  accountingStandard: 'US_GAAP',
  isRestated,
});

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

const TABLE: MetricTableView = {
  periodType: 'FY',
  columns: [column('FY 2024', '2024-12-31', true), column('FY 2025', '2025-12-31')],
  provenance: {
    providerId: 'sec_edgar',
    sourceRef: null,
    fetchedAt: '2026-12-19T08:00:00.000Z',
    asOf: '2025-12-31',
    quality: 'A',
    delay: 'periodic',
    lineSource: null,
  },
  emptyReasonHu: null,
  rows: [
    {
      id: 'revenue',
      labelHu: 'Árbevétel',
      unit: 'money',
      cells: [
        cell({ value: '800000000' }),
        cell({
          value: '1000000000',
          provenance: {
            providerId: 'sec_edgar',
            sourceRef: null,
            fetchedAt: '2026-12-19T08:00:00.000Z',
            asOf: '2025-12-31',
            quality: 'A',
            delay: 'periodic',
            lineSource: 'us-gaap:Revenues',
          },
        }),
      ],
    },
    {
      id: 'gross_margin',
      labelHu: 'Bruttó árrés',
      unit: 'ratio',
      cells: [
        cell({ unit: 'ratio', status: 'missing', reasonHu: 'Hiányzó bemenet: cogs' }),
        cell({ unit: 'ratio', value: '0.4', status: 'derived' }),
      ],
    },
    {
      id: 'eps_diluted',
      labelHu: 'EPS (hígított)',
      unit: 'money_per_share',
      cells: [
        cell({ unit: 'money_per_share', status: 'not_meaningful', reasonHu: 'N/É ok' }),
        cell({ unit: 'money_per_share', value: '2.2' }),
      ],
    },
  ],
};

const row = (id: string) => document.querySelector(`[data-row="${id}"]`) as HTMLElement;

describe('StockFinancials', () => {
  it('oszlopok időrendben dátummal, „módosítva” jelölés; felirat pénznemmel, standarddal, forrással', () => {
    render(<StockFinancials table={TABLE} basePath="/stocks/abc/financials" />);
    const table = screen.getByTestId('statement-table');
    const headers = within(table)
      .getAllByRole('columnheader')
      .map((th) => th.textContent);
    expect(headers[1]).toContain('FY 2024');
    expect(headers[1]).toContain('2024. 12. 31.');
    expect(headers[1]).toContain('módosítva');
    expect(headers[2]).toContain('FY 2025');
    expect(table).toHaveTextContent(
      'Pénznem: USD · US GAAP · Forrás: SEC EDGAR (A – hivatalos bejelentés)',
    );
  });

  it('cellák: rövidített pénz, százalék „Számított” jelvénnyel, hiány „—”, N/É; forrássor a súgóban', () => {
    render(<StockFinancials table={TABLE} basePath="/stocks/abc/financials" />);
    expect(row('revenue')).toHaveTextContent('800,00 M');
    expect(row('revenue')).toHaveTextContent('1,00 Mrd');
    expect(within(row('revenue')).getAllByRole('cell')[1]).toHaveAttribute(
      'title',
      'Forrássor: us-gaap:Revenues',
    );
    expect(row('gross_margin')).toHaveTextContent('40,00%');
    // A „Számított” jelvény soronként egyszer (a sorcímkénél), nem cellánként.
    expect(within(row('gross_margin')).getAllByText('Számított')).toHaveLength(1);
    expect(within(row('gross_margin')).getByRole('rowheader')).toHaveTextContent('Számított');
    expect(within(row('gross_margin')).getAllByRole('cell')[0]).toHaveTextContent('—');
    expect(row('eps_diluted')).toHaveTextContent('N/É');
    expect(row('eps_diluted')).toHaveTextContent('2,20');
  });

  it('időszakváltó: az aktív elem jelölve, a linkek a ?period= paraméterrel', () => {
    render(<StockFinancials table={TABLE} basePath="/stocks/abc/financials" />);
    const toggle = screen.getByRole('navigation', { name: 'Időszak' });
    expect(within(toggle).getByRole('link', { name: 'Éves' })).toHaveAttribute(
      'aria-current',
      'true',
    );
    expect(within(toggle).getByRole('link', { name: 'Éves' })).toHaveAttribute(
      'href',
      '/stocks/abc/financials',
    );
    expect(within(toggle).getByRole('link', { name: 'Negyedéves' })).toHaveAttribute(
      'href',
      '/stocks/abc/financials?period=Q',
    );
    expect(within(toggle).getByRole('link', { name: 'TTM' })).toHaveAttribute(
      'href',
      '/stocks/abc/financials?period=TTM',
    );
  });

  it('nincs oszlop → üres állapot a use case magyarázatával, grafikon nélkül', () => {
    render(
      <StockFinancials
        table={{
          ...TABLE,
          periodType: 'Q',
          columns: [],
          rows: [],
          emptyReasonHu: 'A forrás nem közöl negyedéves adatot – az éves nézet elérhető.',
        }}
        basePath="/stocks/abc/financials"
      />,
    );
    expect(
      screen.getByText('A forrás nem közöl negyedéves adatot – az éves nézet elérhető.'),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('statement-table')).not.toBeInTheDocument();
    expect(screen.queryByText('Táblázat')).not.toBeInTheDocument();
  });
});
