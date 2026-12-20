'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartContainer } from '@/components/data-display/chart-container';
import { MissingValue } from '@/components/data-display/missing-value';
import { formatCompact, formatMoney, formatPercent } from '@/lib/format';

export interface BarSeries {
  readonly id: string;
  readonly labelHu: string;
  /** Formázatlan decimális szöveg oszloponként; `null` = hiányzó adat (nem 0 – nem rajzolunk oszlopot). */
  readonly values: readonly (string | null)[];
}

const SERIES_COLORS = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)'] as const;

/**
 * Csoportosított oszlopdiagram (09_UI_UX_DESIGN.md 4.2: ≤ 3 sor) táblázat nézettel. A decimális szöveg
 * csak a rajzoláshoz alakul számmá; a tooltip és a táblázat a pontos értéket formázza.
 */
export function StatementBarChart({
  title,
  columns,
  series,
  currency,
  sourceHu,
  valueKind = 'money',
  stacked = false,
}: {
  title: string;
  columns: readonly { readonly key: string; readonly labelHu: string }[];
  series: readonly BarSeries[];
  /** Pénzösszegnél a pénznem; aránynál (`valueKind="ratio"`) csak a feliratban szerepel. */
  currency: string;
  sourceHu: string;
  /** `ratio`: előjeles arány (pl. növekedés) – százalékos tengely és 0-s alapvonal (divergáló oszlop). */
  valueKind?: 'money' | 'ratio';
  /** Halmozott oszlop (rész-egész, pl. kötelezettség + saját tőke = eszközök); a lekerekítés csak a felső elemen. */
  stacked?: boolean;
}) {
  const isRatio = valueKind === 'ratio';
  const formatExact = (value: string) =>
    isRatio ? formatPercent(value, { signDisplay: 'exceptZero' }) : formatMoney(value, currency);
  const formatAxis = (value: number) =>
    isRatio ? formatPercent(value, { decimals: 0 }) : formatCompact(value, 0);
  const data = columns.map((column, index) => ({
    period: column.labelHu,
    ...Object.fromEntries(
      series.map((item) => {
        const value = item.values[index];
        return [item.id, value === null || value === undefined ? null : Number(value)];
      }),
    ),
  }));
  const exact = (seriesIndex: number, columnIndex: number) =>
    series[seriesIndex]?.values[columnIndex] ?? null;
  const summary = `${title}: ${series.map((item) => item.labelHu).join(', ')}; ${columns.length} időszak (${columns[0]?.labelHu ?? ''} – ${columns.at(-1)?.labelHu ?? ''})${isRatio ? '' : `, ${currency}`}.`;

  const chart = (
    <div className="h-72 w-full" data-testid="statement-bar-chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 8 }} barGap={2}>
          <CartesianGrid stroke="var(--hairline)" vertical={false} />
          <XAxis
            dataKey="period"
            stroke="var(--ink-secondary)"
            tickLine={false}
            className="text-xs"
          />
          <YAxis
            tickFormatter={formatAxis}
            stroke="var(--ink-secondary)"
            tickLine={false}
            axisLine={false}
            width={64}
            className="text-xs tabular-nums"
          />
          <Tooltip
            formatter={(_value, name, item) => {
              const seriesIndex = series.findIndex((entry) => entry.id === item.dataKey);
              const columnIndex = data.findIndex((row) => row.period === item.payload?.period);
              const value = exact(seriesIndex, columnIndex);
              return [value === null ? 'Nincs adat' : formatExact(value), name];
            }}
            labelFormatter={(label) => `${String(label)} · Forrás: ${sourceHu}`}
            contentStyle={{
              background: 'var(--surface)',
              borderColor: 'var(--hairline)',
              color: 'var(--ink-primary)',
            }}
          />
          {isRatio ? <ReferenceLine y={0} stroke="var(--ink-secondary)" /> : null}
          {/* `itemSorter={null}`: a jelmagyarázat a sorozatok sorrendjét követi (alapból betűrendbe rendezne). */}
          <Legend wrapperStyle={{ color: 'var(--ink-primary)' }} itemSorter={null} />
          {series.map((item, index) => (
            <Bar
              key={item.id}
              dataKey={item.id}
              name={item.labelHu}
              fill={SERIES_COLORS[index % SERIES_COLORS.length]}
              stackId={stacked ? 'stack' : undefined}
              isAnimationActive={false}
              radius={!stacked || index === series.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]}
              stroke="var(--surface)"
              strokeWidth={2}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );

  const table = (
    <table className="w-full text-sm">
      <caption className="sr-only">{title}</caption>
      <thead>
        <tr>
          <th scope="col" className="text-left font-medium">
            Időszak
          </th>
          {series.map((item) => (
            <th key={item.id} scope="col" className="text-right font-medium">
              {item.labelHu}
              {isRatio ? '' : ` (${currency})`}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {columns.map((column, columnIndex) => (
          <tr key={column.key}>
            <th scope="row" className="text-left font-normal">
              {column.labelHu}
            </th>
            {series.map((item, seriesIndex) => {
              const value = exact(seriesIndex, columnIndex);
              return (
                <td key={item.id} className="text-right tabular-nums">
                  {value === null ? (
                    <MissingValue />
                  ) : isRatio ? (
                    formatExact(value)
                  ) : (
                    formatCompact(value)
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );

  return <ChartContainer title={title} summary={summary} chart={chart} table={table} />;
}
