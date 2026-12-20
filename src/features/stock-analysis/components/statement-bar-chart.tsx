'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartContainer } from '@/components/data-display/chart-container';
import { MissingValue } from '@/components/data-display/missing-value';
import { formatCompact, formatMoney } from '@/lib/format';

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
}: {
  title: string;
  columns: readonly { readonly key: string; readonly labelHu: string }[];
  series: readonly BarSeries[];
  currency: string;
  sourceHu: string;
}) {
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
  const summary = `${title}: ${series.map((item) => item.labelHu).join(', ')}; ${columns.length} időszak (${columns[0]?.labelHu ?? ''} – ${columns.at(-1)?.labelHu ?? ''}), ${currency}.`;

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
            tickFormatter={(value: number) => formatCompact(value, 0)}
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
              return [value === null ? 'Nincs adat' : formatMoney(value, currency), name];
            }}
            labelFormatter={(label) => `${String(label)} · Forrás: ${sourceHu}`}
            contentStyle={{
              background: 'var(--surface)',
              borderColor: 'var(--hairline)',
              color: 'var(--ink-primary)',
            }}
          />
          {/* `itemSorter={null}`: a jelmagyarázat a sorozatok sorrendjét követi (alapból betűrendbe rendezne). */}
          <Legend wrapperStyle={{ color: 'var(--ink-primary)' }} itemSorter={null} />
          {series.map((item, index) => (
            <Bar
              key={item.id}
              dataKey={item.id}
              name={item.labelHu}
              fill={SERIES_COLORS[index % SERIES_COLORS.length]}
              radius={[4, 4, 0, 0]}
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
              {item.labelHu} ({currency})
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
                  {value === null ? <MissingValue /> : formatCompact(value)}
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
