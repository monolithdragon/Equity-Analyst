'use client';

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartContainer } from '@/components/data-display/chart-container';
import { MissingValue } from '@/components/data-display/missing-value';
import { formatPercent } from '@/lib/format';
import type { BarSeries } from './statement-bar-chart';

const SERIES_COLORS = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)'] as const;

/**
 * Arány-trend többvonalas grafikonon (09_UI_UX_DESIGN.md 4.2 és 6.: ≤ 3 vonal, 2 px, ≥ 8 px jelölő, közvetlen címke a
 * sorozat végén), táblázat nézettel. A decimális szöveg csak a rajzoláshoz alakul számmá; a hiányzó pont rés marad.
 */
export function RatioLineChart({
  title,
  columns,
  series,
  sourceHu,
}: {
  title: string;
  columns: readonly { readonly key: string; readonly labelHu: string }[];
  series: readonly BarSeries[];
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
  /** Az utolsó ismert érték indexe sorozatonként (ide kerül a közvetlen címke). */
  const lastIndex = Object.fromEntries(
    series.map((item) => [item.id, item.values.findLastIndex((value) => value !== null)]),
  );
  const exact = (seriesIndex: number, columnIndex: number) =>
    series[seriesIndex]?.values[columnIndex] ?? null;
  const summary = `${title}: ${series.map((item) => item.labelHu).join(', ')}; ${columns.length} időszak (${columns[0]?.labelHu ?? ''} – ${columns.at(-1)?.labelHu ?? ''}).`;

  const chart = (
    <div className="h-72 w-full" data-testid="ratio-line-chart">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 96, bottom: 0, left: 8 }}>
          <CartesianGrid stroke="var(--hairline)" vertical={false} />
          <XAxis
            dataKey="period"
            stroke="var(--ink-secondary)"
            tickLine={false}
            className="text-xs"
          />
          <YAxis
            tickFormatter={(value: number) => formatPercent(value, { decimals: 0 })}
            stroke="var(--ink-secondary)"
            tickLine={false}
            axisLine={false}
            width={56}
            className="text-xs tabular-nums"
          />
          <Tooltip
            formatter={(_value, name, item) => {
              const seriesIndex = series.findIndex((entry) => entry.id === item.dataKey);
              const columnIndex = data.findIndex((row) => row.period === item.payload?.period);
              const value = exact(seriesIndex, columnIndex);
              return [value === null ? 'Nincs adat' : formatPercent(value), name];
            }}
            labelFormatter={(label) => `${String(label)} · Forrás: ${sourceHu}`}
            contentStyle={{
              background: 'var(--surface)',
              borderColor: 'var(--hairline)',
              color: 'var(--ink-primary)',
            }}
          />
          <Legend wrapperStyle={{ color: 'var(--ink-primary)' }} itemSorter={null} />
          {series.map((item, index) => (
            <Line
              key={item.id}
              type="monotone"
              dataKey={item.id}
              name={item.labelHu}
              stroke={SERIES_COLORS[index % SERIES_COLORS.length]}
              strokeWidth={2}
              dot={{ r: 4 }}
              activeDot={{ r: 6 }}
              connectNulls={false}
              isAnimationActive={false}
              label={(props: { index?: number; x?: number | string; y?: number | string }) =>
                props.index === lastIndex[item.id] ? (
                  <text
                    key={`${item.id}-label`}
                    x={Number(props.x) + 8}
                    y={Number(props.y)}
                    dominantBaseline="middle"
                    fill="var(--ink-primary)"
                    className="text-xs"
                  >
                    {item.labelHu}
                  </text>
                ) : (
                  <g key={`${item.id}-${props.index}`} />
                )
              }
            />
          ))}
        </LineChart>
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
                  {value === null ? <MissingValue /> : formatPercent(value)}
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
