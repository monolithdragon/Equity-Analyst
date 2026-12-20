import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { MetricView, StockOverviewView } from '@/application/dto/stock-analysis-view-model';
import { StockOverview } from './stock-overview';

function metric(overrides: Partial<MetricView>): MetricView {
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
    provenance: {
      providerId: 'sec_edgar',
      sourceRef: 'acc-1',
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

const card = (id: string) =>
  screen.getAllByTestId('metric-card').find((item) => item.dataset.metric === id) as HTMLElement;

function overview(overrides: Partial<StockOverviewView> = {}): StockOverviewView {
  return {
    hasStatements: true,
    profile: { sector: null, industry: null, countryCode: 'US' },
    facts: [
      metric({
        id: 'market_cap',
        labelHu: 'Piaci kapitalizáció',
        value: '2200000000',
        status: 'derived',
        basisHu: 'FY 2025',
        warnings: [],
      }),
      metric({
        id: 'pe',
        labelHu: 'P/E',
        unit: 'multiple',
        status: 'not_meaningful',
        reasonHu: 'Nem értelmezhető – negatív EPS.',
      }),
      metric({
        id: 'beta',
        labelHu: 'Béta',
        unit: 'number',
        status: 'missing',
        reasonHu: 'Nincs forrásunk a bétához.',
        provenance: null,
      }),
      metric({
        id: 'eps',
        labelHu: 'EPS (hígított)',
        unit: 'money_per_share',
        value: '2.2',
        fxNotes: [
          {
            inputName: 'eps',
            originalValue: '2',
            originalCurrency: 'EUR',
            convertedCurrency: 'USD',
            rate: '1.1',
            rateDate: '2025-12-31',
            source: 'ECB (Frankfurter)',
          },
        ],
      }),
    ],
    ...overrides,
  };
}

describe('StockOverview', () => {
  it('kártyák: formázott érték „Számított” jelvénnyel, alap, forrás dátummal', () => {
    render(<StockOverview overview={overview()} />);
    const cap = card('market_cap');
    expect(cap).toHaveTextContent('2,20 Mrd USD');
    expect(within(cap).getByText('Számított')).toBeInTheDocument();
    expect(cap).toHaveTextContent('Alap: FY 2025');
    expect(cap).toHaveTextContent('Forrás: SEC EDGAR · 2025. 12. 31.');
  });

  it('N/É az okkal; hiányzó adat „—” az okkal, nem 0', () => {
    render(<StockOverview overview={overview()} />);
    expect(card('pe')).toHaveTextContent('N/É');
    expect(card('pe')).toHaveTextContent('Nem értelmezhető – negatív EPS.');
    expect(card('beta')).toHaveTextContent('—');
    expect(card('beta')).toHaveTextContent('Nincs forrásunk a bétához.');
    expect(card('beta')).not.toHaveTextContent(/\b0\b/);
  });

  it('devizaátváltás jelölése az eredeti értékkel és árfolyammal (FR-STK-11)', () => {
    render(<StockOverview overview={overview()} />);
    expect(within(card('eps')).getByTestId('fx-note')).toHaveTextContent(
      'Eredeti: 2,00 EUR · árfolyam 1,1000 EUR→USD (ECB (Frankfurter), 2025. 12. 31.)',
    );
  });

  it('kimutatás nélkül magyarázó üres állapot; a profil hiányzó mezői „—”', () => {
    render(<StockOverview overview={overview({ hasStatements: false })} />);
    expect(screen.getByText('Nincs tárolt kimutatás')).toBeInTheDocument();
    expect(screen.getAllByText('Nincs forrásunk ehhez az adathoz.')).toHaveLength(2);
    expect(screen.getByText('US')).toBeInTheDocument();
  });
});
