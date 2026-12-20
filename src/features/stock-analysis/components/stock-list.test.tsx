import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { MetricView, StockListItemView } from '@/application/dto/stock-analysis-view-model';
import { StockList } from './stock-list';

const metric = (overrides: Partial<MetricView>): MetricView => ({
  id: 'x',
  labelHu: 'x',
  formula: null,
  value: null,
  unit: 'money_per_share',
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
});

const item = (overrides: Partial<StockListItemView>): StockListItemView => ({
  instrumentId: 'i-1',
  name: 'APPLE INC',
  symbol: 'AAPL',
  exchangeMic: 'XNAS',
  exchangeName: 'Nasdaq',
  tradingCurrency: 'USD',
  price: metric({ value: '337.76' }),
  dailyChange: metric({ unit: 'ratio', currency: null, value: '0.0275', status: 'derived' }),
  quoteTime: '2026-12-18T21:00:00.000Z',
  ...overrides,
});

describe('StockList', () => {
  it('táblázat: név linkkel, ár, előjeles napi változás; ár nélkül „—”, nem 0', () => {
    render(
      <StockList
        list={{
          recent: [],
          stocks: [
            item({}),
            item({
              instrumentId: 'i-2',
              name: 'OTP Bank Plc',
              symbol: 'OTP',
              exchangeMic: 'XBUD',
              exchangeName: 'Budapesti Értéktőzsde',
              price: metric({
                status: 'missing',
                currency: 'HUF',
                reasonHu: 'A forrás nem közölte ezt az adatot.',
              }),
              dailyChange: metric({
                unit: 'ratio',
                status: 'missing',
                reasonHu: 'Hiányzó bemenet.',
              }),
              quoteTime: null,
            }),
          ],
        }}
      />,
    );
    const table = screen.getByTestId('stock-list');
    expect(within(table).getByRole('link', { name: 'APPLE INC' })).toHaveAttribute(
      'href',
      '/stocks/i-1',
    );
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows[0]).toHaveTextContent('337,76 USD');
    expect(rows[0]).toHaveTextContent('+2,75%');
    expect(rows[1]).toHaveTextContent('—');
    expect(rows[1]).not.toHaveTextContent(/\b0\b/);
    expect(screen.queryByTestId('recent-stocks')).not.toBeInTheDocument();
  });

  it('legutóbb elemzett kártyák a megnyitás idejével; üres listánál útmutató', () => {
    const { unmount } = render(
      <StockList
        list={{
          stocks: [item({})],
          recent: [{ ...item({}), lastViewedAt: '2026-12-20T10:02:00.000Z' }],
        }}
      />,
    );
    const recent = screen.getByTestId('recent-stocks');
    expect(recent).toHaveTextContent('APPLE INC');
    expect(recent).toHaveTextContent('Megnyitva: 2026. 12. 20. 11:02');
    unmount();
    render(<StockList list={{ stocks: [], recent: [] }} />);
    expect(screen.getByText('Még nincs elemzett részvény')).toBeInTheDocument();
  });
});
