import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type {
  MetricView,
  PriceHistoryView,
  PriceRangeView,
} from '@/application/dto/stock-analysis-view-model';
import { PriceChart } from './price-chart';

const ret = (value: string): MetricView => ({
  id: 'period_return',
  labelHu: 'Időszaki hozam',
  formula: {
    id: 'X-11',
    nameHu: 'Időszaki hozam',
    abbreviation: null,
    descriptionHu: 'x',
    formulaText: 'P_end / P_start − 1',
  },
  value,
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
});

const range = (
  key: PriceRangeView['key'],
  labelHu: string,
  available: boolean,
  startDate: string | null,
  value?: string,
): PriceRangeView => ({
  key,
  labelHu,
  available,
  startDate,
  periodReturn: value ? ret(value) : null,
  annualizedReturn: null,
});

const HISTORY: PriceHistoryView = {
  currency: 'EUR',
  dailyFrom: '2026-08-01',
  provenance: null,
  splitAdjustments: [],
  splitHistoryKnown: true,
  points: [
    { date: '2025-12-19', close: '150' },
    { date: '2026-08-03', close: '170' },
    { date: '2026-11-18', close: '180' },
    { date: '2026-12-18', close: '187.2' },
  ],
  ranges: [
    range('1M', '1H', true, '2026-11-18', '0.04'),
    range('3M', '3H', false, null),
    range('6M', '6H', false, null),
    range('YTD', 'YTD', false, null),
    range('1Y', '1É', true, '2025-12-19', '0.248'),
    range('3Y', '3É', false, null),
    range('5Y', '5É', false, null),
    range('10Y', '10É', false, null),
    range('MAX', 'Max', true, '2025-12-19', '0.248'),
  ],
};

describe('PriceChart', () => {
  it('alapból az 1É; a nem elérhető időszak letiltva; váltáskor a hozam a kiválasztotté', () => {
    render(<PriceChart history={HISTORY} />);
    const group = screen.getByRole('group', { name: 'Időszak' });
    expect(within(group).getByRole('button', { name: '1É' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(group).getByRole('button', { name: '3H' })).toBeDisabled();
    expect(screen.getByTestId('price-range-return')).toHaveTextContent(
      /Időszaki hozam \(1É\):\s*\+24,80%/,
    );
    expect(screen.getByTestId('price-range-return')).toHaveTextContent('előtt heti záróárak');
    fireEvent.click(within(group).getByRole('button', { name: '1H' }));
    expect(screen.getByTestId('price-range-return')).toHaveTextContent(
      /Időszaki hozam \(1H\):\s*\+4,00%/,
    );
    expect(screen.getByTestId('price-range-return')).not.toHaveTextContent('heti záróárak');
  });

  it('táblázat nézet: a kiválasztott időszak pontjai, a legfrissebb elöl, pénznemmel', () => {
    render(<PriceChart history={HISTORY} />);
    fireEvent.click(screen.getByRole('button', { name: '1H' }));
    fireEvent.click(screen.getByRole('button', { name: 'Táblázat' }));
    const rows = screen.getAllByRole('row').slice(1);
    // A magyar pénzformátum nem törő szóközt (NBSP) használ → összehasonlítás előtt sima szóközre cseréljük.
    expect(rows.map((row) => row.textContent?.replace(/\u00a0/g, ' '))).toEqual([
      '2026. 12. 18.187,20 EUR',
      '2026. 11. 18.180,00 EUR',
    ]);
  });

  it('felosztás-igazítás jelölése; ismeretlen felosztástörténetnél figyelmeztetés', () => {
    const { unmount } = render(
      <PriceChart
        history={{ ...HISTORY, splitAdjustments: [{ date: '2007-12-18', factor: '4' }] }}
      />,
    );
    expect(screen.getByTestId('price-split-note')).toHaveTextContent(
      '2007. 12. 18. előtti árak a 4:1',
    );
    expect(screen.queryByTestId('price-split-unknown')).not.toBeInTheDocument();
    unmount();
    render(<PriceChart history={{ ...HISTORY, splitHistoryKnown: false }} />);
    expect(screen.getByTestId('price-split-unknown')).toHaveTextContent('még nincs lekérve');
  });

  it('nincs idősor → magyarázó üres állapot', () => {
    render(
      <PriceChart
        history={{
          ...HISTORY,
          points: [],
          ranges: HISTORY.ranges.map((item) => ({ ...item, available: false })),
        }}
      />,
    );
    expect(screen.getByText('Nincs árfolyam-idősor')).toBeInTheDocument();
  });
});
