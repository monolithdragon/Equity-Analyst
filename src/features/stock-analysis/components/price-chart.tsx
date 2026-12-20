'use client';

import { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { PriceHistoryView, PriceRangeKey } from '@/application/dto/stock-analysis-view-model';
import { ChartContainer } from '@/components/data-display/chart-container';
import { ValueWithStatus } from '@/components/data-display/value-with-status';
import { EmptyState } from '@/components/feedback/empty-state';
import { providerLabel } from '@/features/instruments/provider-labels';
import { formatDate, formatMoney, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { formatMetricValue } from '../format-metric';
import { MetricFormulaInfo } from './metric-formula-info';

/** Az alapértelmezett időszak: az első elérhető ebben a sorrendben. */
const DEFAULT_ORDER: readonly PriceRangeKey[] = ['1Y', '6M', '3M', '1M', 'MAX'];

/**
 * Árfolyamgrafikon (T-07-11, FR-STK-09): időszakválasztó egy sorban a grafikon felett (csak az elérhető időszak
 * aktív), vonal szálkereszt-tooltippel, táblázat nézet, az időszaki hozam (X-11) képlet-súgóval.
 * A pontok szűrése a kiválasztott kezdőnap szerint csak megjelenítés; a hozamot a view model adja.
 */
export function PriceChart({ history }: { history: PriceHistoryView }) {
  const fallback =
    DEFAULT_ORDER.map((key) => history.ranges.find((item) => item.key === key)).find(
      (item) => item?.available,
    ) ?? null;
  const [selected, setSelected] = useState<PriceRangeKey | null>(fallback?.key ?? null);
  const range = history.ranges.find((item) => item.key === selected) ?? null;

  const data = useMemo(
    () =>
      history.points
        .filter(
          (point) => range?.startDate === null || range === null || point.date >= range.startDate,
        )
        .map((point) => ({ date: point.date, close: Number(point.close), exact: point.close })),
    [history.points, range],
  );

  if (history.points.length < 2 || history.currency === null || range === null) {
    return (
      <EmptyState
        title="Nincs árfolyam-idősor"
        description="Ehhez a jegyzéshez még nincs tárolt napi árfolyam. A „Frissítés” letölti (USA: 5 év napi, máshol 100 nap napi + 25 év heti)."
      />
    );
  }
  const currency = history.currency;
  const source = history.provenance ? providerLabel(history.provenance.providerId) : '—';
  const first = data[0];
  const last = data.at(-1);
  const summary = `Árfolyam ${range.labelHu}: ${first ? formatDate(first.date) : ''} – ${last ? formatDate(last.date) : ''}, ${data.length} pont, ${currency}.`;

  const filters = (
    <div role="group" aria-label="Időszak" className="flex flex-wrap gap-1">
      {history.ranges.map((item) => (
        <button
          key={item.key}
          type="button"
          disabled={!item.available}
          aria-pressed={item.key === selected}
          title={item.available ? undefined : 'Ehhez az időszakhoz nincs elég tárolt adat'}
          onClick={() => setSelected(item.key)}
          className={cn(
            'rounded-md px-2 py-1 text-xs tabular-nums focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40',
            item.key === selected
              ? 'bg-muted font-medium text-ink'
              : 'text-ink-muted hover:text-ink',
          )}
        >
          {item.labelHu}
        </button>
      ))}
    </div>
  );

  const chart = (
    <div className="space-y-3">
      <div
        className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm"
        data-testid="price-range-return"
      >
        {range.periodReturn ? (
          <span className="inline-flex items-center gap-1">
            <span className="text-ink-muted">Időszaki hozam ({range.labelHu}):</span>
            <span className="font-semibold">
              <ValueWithStatus
                value={formatMetricValue(range.periodReturn, { signed: true })}
                status={range.periodReturn.status}
                reason={range.periodReturn.reasonHu ?? undefined}
                showBadge={false}
              />
            </span>
            <MetricFormulaInfo metric={range.periodReturn} />
          </span>
        ) : null}
        {range.annualizedReturn ? (
          <span className="inline-flex items-center gap-1">
            <span className="text-ink-muted">évesítve:</span>
            <span className="font-semibold">
              {formatMetricValue(range.annualizedReturn, { signed: true })}
            </span>
          </span>
        ) : null}
        {!history.splitHistoryKnown ? (
          <span className="text-xs text-ink" data-testid="price-split-unknown">
            ⚠ A felosztástörténet még nincs lekérve: ha a forrás árai nincsenek felosztásra
            igazítva, a hosszú távú hozam félrevezető lehet. A „Frissítés” lekéri.
          </span>
        ) : null}
        {history.splitAdjustments.map((split) => (
          <span key={split.date} className="text-xs text-ink-muted" data-testid="price-split-note">
            A {formatDate(split.date)} előtti árak a {formatNumber(split.factor, { decimals: 0 })}:1
            felosztásra igazítva (X-16).
          </span>
        ))}
        {history.dailyFrom && first && first.date < history.dailyFrom ? (
          <span className="text-xs text-ink-muted">
            {formatDate(history.dailyFrom)} előtt heti záróárak.
          </span>
        ) : null}
      </div>
      <div className="h-72 w-full" data-testid="price-chart">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
            <CartesianGrid stroke="var(--hairline)" vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={(value: string) => formatDate(value).slice(0, 9)}
              stroke="var(--ink-secondary)"
              tickLine={false}
              minTickGap={48}
              className="text-xs tabular-nums"
            />
            <YAxis
              domain={['auto', 'auto']}
              tickFormatter={(value: number) => formatNumber(value, { decimals: 0 })}
              stroke="var(--ink-secondary)"
              tickLine={false}
              axisLine={false}
              width={64}
              className="text-xs tabular-nums"
            />
            <Tooltip
              cursor={{ stroke: 'var(--ink-secondary)', strokeDasharray: '3 3' }}
              formatter={(_value, _name, item) => [
                formatMoney(String(item.payload?.exact ?? ''), currency),
                'Záróár',
              ]}
              labelFormatter={(label) => `${formatDate(String(label))} · Forrás: ${source}`}
              contentStyle={{
                background: 'var(--surface)',
                borderColor: 'var(--hairline)',
                color: 'var(--ink-primary)',
              }}
            />
            <Line
              type="monotone"
              dataKey="close"
              name="Záróár"
              stroke="var(--series-1)"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );

  const table = (
    <div className="max-h-80 overflow-y-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">Záróárak – {range.labelHu}</caption>
        <thead>
          <tr>
            <th scope="col" className="text-left font-medium">
              Nap
            </th>
            <th scope="col" className="text-right font-medium">
              Záróár ({currency})
            </th>
          </tr>
        </thead>
        <tbody>
          {[...data].reverse().map((point) => (
            <tr key={point.date}>
              <th scope="row" className="text-left font-normal tabular-nums">
                {formatDate(point.date)}
              </th>
              <td className="text-right tabular-nums">{formatMoney(point.exact, currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <ChartContainer
      title="Árfolyam"
      summary={summary}
      chart={chart}
      table={table}
      filters={filters}
    />
  );
}
