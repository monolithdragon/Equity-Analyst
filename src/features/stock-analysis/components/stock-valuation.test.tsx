import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { MetricView, ValuationView } from '@/application/dto/stock-analysis-view-model';
import { StockValuation } from './stock-valuation';

function metric(overrides: Partial<MetricView>): MetricView {
  return {
    id: 'x',
    labelHu: 'x',
    formula: null,
    value: null,
    unit: 'multiple',
    currency: 'USD',
    status: 'derived',
    reasonHu: null,
    reason: null,
    context: null,
    warnings: [],
    inputs: [],
    basisHu: 'FY 2025',
    provenance: {
      providerId: 'sec_edgar',
      sourceRef: null,
      fetchedAt: '2026-12-19T08:00:00.000Z',
      asOf: '2025-12-31',
      quality: 'A',
      delay: 'periodic',
      lineSource: null,
    },
    fxNotes: [],
    ...overrides,
  };
}

const formula = (id: 'S-12' | 'S-15') => ({
  id,
  nameHu: 'x',
  abbreviation: null,
  descriptionHu: 'x',
  formulaText: 'x',
});

const VALUATION: ValuationView = {
  earningsBasisHu: 'FY 2025 (TTM nem számolható)',
  metrics: [
    metric({
      id: 'market_cap',
      labelHu: 'Piaci kapitalizáció',
      unit: 'money',
      value: '2200000000',
      formula: formula('S-15'),
    }),
    metric({
      id: 'pe',
      labelHu: 'P/E',
      status: 'not_meaningful',
      reason: 'NOT_MEANINGFUL',
      reasonHu: 'Nem értelmezhető – negatív EPS.',
      formula: formula('S-12'),
    }),
    metric({
      id: 'price_to_sales',
      labelHu: 'P/S',
      value: '20',
      fxNotes: [
        {
          inputName: 'revenueTtm',
          originalValue: '1000',
          originalCurrency: 'EUR',
          convertedCurrency: 'USD',
          rate: '1.1',
          rateDate: '2025-12-31',
          source: 'ECB (Frankfurter)',
        },
      ],
    }),
    metric({
      id: 'forward_pe',
      labelHu: 'Forward P/E',
      status: 'missing',
      reasonHu: 'Nincs forrásunk elemzői EPS-becsléshez.',
      provenance: null,
    }),
    metric({
      id: 'enterprise_value',
      labelHu: 'Vállalatérték (EV)',
      unit: 'money',
      value: '2550000000',
      warnings: [{ code: 'ASSUMED_ZERO', messageHu: 'A forrás nem közölte az elsőbbségi tőkét …' }],
    }),
  ],
};

const row = (id: string) => document.querySelector(`[data-metric="${id}"]`) as HTMLElement;

describe('StockValuation', () => {
  it('negatív EPS → P/E „N/É” az okkal, nem szám (FR-STK-07 AC)', () => {
    render(<StockValuation valuation={VALUATION} />);
    expect(row('pe')).toHaveAttribute('data-status', 'not_meaningful');
    expect(within(row('pe')).getAllByRole('cell')[0]).toHaveTextContent('N/É');
    expect(row('pe')).toHaveTextContent('Nem értelmezhető – negatív EPS.');
    expect(row('pe')).not.toHaveTextContent(/\d+,\d×/);
    expect(row('pe')).toHaveTextContent('S-12');
  });

  it('érték, alap, figyelmeztetés, devizaátváltás (FR-STK-11), forrás; hiányzó forrás okkal', () => {
    render(<StockValuation valuation={VALUATION} />);
    expect(screen.getByTestId('earnings-basis')).toHaveTextContent('FY 2025 (TTM nem számolható)');
    expect(row('market_cap')).toHaveTextContent('2,20 Mrd USD');
    expect(row('price_to_sales')).toHaveTextContent('20,0×');
    expect(within(row('price_to_sales')).getByTestId('fx-note')).toHaveTextContent(
      'Eredeti: 1 000,00 EUR',
    );
    expect(row('enterprise_value')).toHaveTextContent('⚠ A forrás nem közölte az elsőbbségi tőkét');
    expect(row('market_cap')).toHaveTextContent('Forrás: SEC EDGAR · 2025. 12. 31.');
    expect(row('forward_pe')).toHaveTextContent('Nincs forrásunk elemzői EPS-becsléshez.');
  });

  it('ha egyetlen mutató sem számolható → magyarázó üres állapot is', () => {
    render(
      <StockValuation
        valuation={{
          earningsBasisHu: null,
          metrics: VALUATION.metrics.map((item) => ({
            ...item,
            value: null,
            status: 'missing' as const,
          })),
        }}
      />,
    );
    expect(screen.getByText('Nincs számolható értékeltségi mutató')).toBeInTheDocument();
    expect(screen.getByTestId('earnings-basis')).toHaveTextContent('nincs tárolt kimutatás');
  });
});
