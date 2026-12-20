import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { GrowthView, MetricView } from '@/application/dto/stock-analysis-view-model';
import { StockGrowth } from './stock-growth';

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

function growth(overrides: Partial<GrowthView> = {}): GrowthView {
  return {
    operatingLeverageSummary: { median: '1.8', min: '0.9', max: '2.4', validPairCount: 4 },
    table: {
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
        {
          id: 'revenue_growth',
          labelHu: 'Árbevétel-növekedés',
          unit: 'ratio',
          cells: [cell({ value: '0.25' })],
        },
        {
          id: 'net_income_growth',
          labelHu: 'Nettó eredmény növekedése',
          unit: 'ratio',
          cells: [
            cell({
              status: 'not_meaningful',
              reason: 'NEGATIVE_BASE',
              context: 'TURNAROUND',
              reasonHu: 'Nem pozitív kiinduló értékből a növekedési százalék félrevezető.',
            }),
          ],
        },
        {
          id: 'eps_growth',
          labelHu: 'EPS-növekedés',
          unit: 'ratio',
          cells: [cell({ value: '-0.052' })],
        },
      ],
    },
    ...overrides,
  };
}

const row = (id: string) => document.querySelector(`[data-row="${id}"]`) as HTMLElement;

describe('StockGrowth', () => {
  it('előjeles százalékok; nem pozitív bázisnál szöveg, nem százalék („Fordulat”)', () => {
    render(<StockGrowth growth={growth()} basePath="/stocks/abc/growth" />);
    expect(row('revenue_growth')).toHaveTextContent('+25,00%');
    expect(row('eps_growth')).toHaveTextContent('−5,20%');
    const turnaround = within(row('net_income_growth')).getByText(
      'Fordulat (veszteségből nyereség)',
    );
    expect(turnaround).toHaveAttribute('data-context', 'TURNAROUND');
    expect(row('net_income_growth')).not.toHaveTextContent('%');
  });

  it('DOL-összefoglaló: medián, tartomány, évpárok; kevés évpárnál magyarázat', () => {
    const { unmount } = render(<StockGrowth growth={growth()} basePath="/stocks/abc/growth" />);
    expect(screen.getByTestId('dol-summary')).toHaveTextContent(
      'Medián: 1,80× · tartomány: 0,90× – 2,40×',
    );
    expect(screen.getByTestId('dol-summary')).toHaveTextContent('4 érvényes évpárból');
    unmount();
    render(
      <StockGrowth
        growth={growth({ operatingLeverageSummary: null })}
        basePath="/stocks/abc/growth"
      />,
    );
    expect(screen.getByTestId('dol-summary')).toHaveTextContent('legalább 3 érvényes évpár kell');
  });

  it('időszakváltó: Éves / Negyedéves (TTM nincs); negyedéves nézetben nincs DOL-kártya', () => {
    render(
      <StockGrowth
        growth={growth({ table: { ...growth().table, periodType: 'Q' } })}
        basePath="/stocks/abc/growth"
      />,
    );
    const toggle = screen.getByRole('navigation', { name: 'Időszak' });
    expect(
      within(toggle)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Éves', 'Negyedéves']);
    expect(screen.getByText('Az előző év azonos negyedévéhez képest.')).toBeInTheDocument();
    expect(screen.queryByTestId('dol-summary')).not.toBeInTheDocument();
  });
});
