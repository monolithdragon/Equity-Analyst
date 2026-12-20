import { describe, expect, it } from 'vitest';
import type { StoredPriceBar } from '@/application/ports/repositories';
import { currencyCode } from '@/domain/shared/currency';
import { dec } from '@/domain/shared/decimal';
import { buildPriceHistory, mergeSeries } from './price-history';

const bar = (date: string, close: string, adjusted: string | null = null): StoredPriceBar => ({
  date,
  open: null,
  high: null,
  low: null,
  close: dec(close),
  adjustedClose: adjusted === null ? null : dec(adjusted),
  volume: null,
  currency: currencyCode('EUR'),
  providerId: 'alpha_vantage',
});

/** Hétköznaponkénti napi sor `from`-tól `to`-ig, lineárisan növekvő árral. */
function dailySeries(from: string, to: string, start = 100, step = 0.1): StoredPriceBar[] {
  const bars: StoredPriceBar[] = [];
  let price = start;
  for (
    let t = Date.parse(`${from}T00:00:00Z`);
    t <= Date.parse(`${to}T00:00:00Z`);
    t += 86_400_000
  ) {
    const day = new Date(t).getUTCDay();
    if (day === 0 || day === 6) continue;
    bars.push(bar(new Date(t).toISOString().slice(0, 10), price.toFixed(4)));
    price += step;
  }
  return bars;
}

const range = (view: ReturnType<typeof buildPriceHistory>, key: string) =>
  view.ranges.find((item) => item.key === key);

describe('mergeSeries', () => {
  it('a napi kezdete előtti heti pontok + a napi sor, időrendben; az igazított záróár az elsődleges', () => {
    const merged = mergeSeries(
      [bar('2026-12-17', '10', '9.5'), bar('2026-12-16', '11')],
      [bar('2026-12-11', '12'), bar('2026-12-18', '99'), bar('2026-12-04', '13')],
    );
    expect(merged.dailyFrom).toBe('2026-12-16');
    expect(merged.points.map((point) => [point.date, point.value.toFixed()])).toEqual([
      ['2026-12-04', '13'],
      ['2026-12-11', '12'],
      ['2026-12-16', '11'],
      ['2026-12-17', '9.5'],
    ]);
  });
});

describe('buildPriceHistory', () => {
  it('csak azok az időszakok aktívak, amelyekhez az adat elér; a Max mindig (≥ 2 pontnál)', () => {
    const view = buildPriceHistory(dailySeries('2026-05-01', '2026-12-18'), [], null);
    expect(view.ranges.map((item) => [item.labelHu, item.available])).toEqual([
      ['1H', true],
      ['3H', true],
      ['6H', true],
      ['YTD', false],
      ['1É', false],
      ['3É', false],
      ['5É', false],
      ['10É', false],
      ['Max', true],
    ]);
    expect(range(view, '1M')?.startDate).toBe('2026-11-18');
    expect(view.currency).toBe('EUR');
  });

  it('X-11 időszaki hozam a kezdő- és záróárból; az évesített csak 1 évnél hosszabb időszakra', () => {
    const view = buildPriceHistory(
      [bar('2026-11-18', '100'), bar('2026-12-18', '110')],
      [bar('2016-12-16', '50'), bar('2021-12-17', '80')],
      null,
    );
    const month = range(view, '1M');
    expect(month?.periodReturn).toMatchObject({ value: '0.1', status: 'derived' });
    expect(month?.periodReturn?.formula?.id).toBe('X-11');
    expect(month?.annualizedReturn).toBeNull();
    expect(range(view, '5Y')?.periodReturn?.value).toBe('0.375'); // 110 / 80 − 1
    expect(Number(range(view, '10Y')?.annualizedReturn?.value)).toBeCloseTo(
      2.2 ** (1 / 10.0055) - 1,
      3,
    );
    expect(range(view, 'MAX')?.startDate).toBe('2016-12-16');
  });

  it('nem igazított heti sor felosztással → a korábbi árak igazítva, a hozam ebből; a felosztás jelölve', () => {
    const view = buildPriceHistory(
      [bar('2026-12-18', '40')],
      [bar('2007-12-14', '160'), bar('2007-12-21', '40')],
      null,
      [{ effectiveDate: '2007-12-18', ratioFrom: dec('1'), ratioTo: dec('4') }],
    );
    expect(view.points.map((point) => point.close)).toEqual(['40', '40', '40']);
    expect(range(view, 'MAX')?.periodReturn?.value).toBe('0');
    expect(view.splitAdjustments).toEqual([{ date: '2007-12-18', factor: '4' }]);
  });

  it('nincs vagy egy pont → minden időszak inaktív, hozam nélkül (nem 0)', () => {
    const empty = buildPriceHistory([], [], null);
    expect(empty.ranges.every((item) => !item.available && item.periodReturn === null)).toBe(true);
    expect(empty.points).toEqual([]);
    const single = buildPriceHistory([bar('2026-12-18', '10')], [], null);
    expect(single.ranges.some((item) => item.available)).toBe(false);
  });
});
