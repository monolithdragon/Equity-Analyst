import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { MetricView, StockHeaderView } from '@/application/dto/stock-analysis-view-model';
import { StockHeader } from './stock-header';

vi.mock('@/features/instruments/refresh-button', () => ({
  RefreshButton: () => <button type="button">Frissítés</button>,
}));

const provenance = {
  providerId: 'alpha_vantage',
  sourceRef: null,
  fetchedAt: '2026-12-19T08:00:00.000Z',
  asOf: '2026-12-18T21:00:00.000Z',
  quality: 'B' as const,
  delay: 'end_of_day' as const,
  lineSource: null,
};

function metric(overrides: Partial<MetricView>): MetricView {
  return {
    id: 'x',
    labelHu: 'x',
    formula: null,
    value: null,
    unit: 'money_per_share',
    currency: 'EUR',
    status: 'actual',
    reasonHu: null,
    reason: null,
    context: null,
    warnings: [],
    inputs: [],
    basisHu: null,
    provenance,
    fxNotes: [],
    ...overrides,
  };
}

function header(overrides: Partial<StockHeaderView> = {}): StockHeaderView {
  return {
    instrumentId: 'id-1',
    name: 'SAP SE',
    countryCode: 'DE',
    identifiers: [{ idType: 'ISIN', value: 'DE0007164600' }],
    listing: {
      id: 'listing-1',
      symbol: 'SAP',
      exchangeMic: 'XETR',
      exchangeName: 'Xetra (Deutsche Börse)',
      tradingCurrency: 'EUR',
    },
    price: metric({ id: 'price', value: '187.2' }),
    previousClose: metric({ id: 'previous_close', value: '180' }),
    dailyChange: metric({ id: 'daily_change', unit: 'ratio', value: '0.04', status: 'derived' }),
    quoteTime: '2026-12-18T21:00:00.000Z',
    quoteDelay: 'end_of_day',
    coverageTier: 2,
    lastFetchedAt: '2026-12-19T08:00:00.000Z',
    isStale: false,
    statementCurrency: 'EUR',
    ...overrides,
  };
}

describe('StockHeader', () => {
  it('név, jegyzés, ár, előjeles napi változás, lefedettség, frissesség, forrás', () => {
    render(<StockHeader header={header()} mock={false} />);
    expect(screen.getByRole('heading', { level: 1, name: 'SAP SE' })).toBeInTheDocument();
    expect(screen.getByTestId('stock-listing')).toHaveTextContent(
      'SAP · Xetra (Deutsche Börse) (XETR) · EUR · ISIN DE0007164600',
    );
    expect(screen.getByTestId('stock-price')).toHaveTextContent('187,20 EUR');
    expect(screen.getByText('+4,00%')).toBeInTheDocument();
    expect(screen.getByText('(emelkedés)')).toBeInTheDocument();
    expect(screen.getByTestId('coverage-tier')).toHaveAttribute('data-tier', '2');
    expect(screen.getByTestId('stock-price')).toHaveTextContent('Napvégi adat · 2026. 12. 18.');
    expect(screen.getByTestId('stock-price')).toHaveTextContent('Forrás: Alpha Vantage');
    expect(screen.queryByTestId('stale-data-banner')).not.toBeInTheDocument();
    expect(screen.queryByTestId('currency-note')).not.toBeInTheDocument();
    expect(screen.queryByTestId('demo-badge')).not.toBeInTheDocument();
  });

  it('a Figyelőlistára / Portfólióhoz gomb a Phase 11-ig letiltva, magyarázattal', () => {
    render(<StockHeader header={header()} mock={false} />);
    for (const name of ['Figyelőlistára', 'Portfólióhoz']) {
      const button = screen.getByRole('button', { name });
      expect(button).toBeDisabled();
      expect(button).toHaveAccessibleDescription('A Phase 11-ben készül el.');
    }
    expect(screen.getByRole('button', { name: 'Frissítés' })).toBeEnabled();
  });

  it('eltérő kimutatás-deviza → jelzés; elavult ár → sáv; fixture → MOCK; hiányzó ár → „—”', () => {
    render(
      <StockHeader
        header={header({
          statementCurrency: 'USD',
          isStale: true,
          price: metric({
            id: 'price',
            value: null,
            status: 'missing',
            reasonHu: 'Nincs árfolyam',
          }),
          dailyChange: metric({
            id: 'daily_change',
            status: 'missing',
            reasonHu: 'Hiányzó bemenet',
          }),
        })}
        mock
      />,
    );
    expect(screen.getByTestId('currency-note')).toHaveTextContent('A kimutatások pénzneme USD');
    expect(screen.getByTestId('stale-data-banner')).toHaveTextContent('Az árfolyam elavult');
    expect(screen.getByTestId('demo-badge')).toHaveAttribute('data-kind', 'MOCK');
    expect(screen.getByTestId('stock-price')).toHaveTextContent('—');
    expect(screen.queryByText('0')).not.toBeInTheDocument();
  });
});
