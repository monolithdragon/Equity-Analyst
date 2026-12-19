'use client';

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCompact, formatDate, formatMoney } from '@/lib/format';
import { DEMO_BASE_CURRENCY, DEMO_PORTFOLIO_SERIES } from '../demo-data';

/** DEMO portfólió-értékgrafikon. A Recharts csak böngészőben fut, ezért kliens komponens. */
export function DemoPortfolioChart() {
  return (
    // A ResponsiveContainer a szülő méretét veszi át: a h-64 magasság kötelező.
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={[...DEMO_PORTFOLIO_SERIES]}
          margin={{ top: 8, right: 16, bottom: 0, left: 8 }}
        >
          <CartesianGrid stroke="var(--hairline)" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={(value: string) => formatDate(value).slice(6)}
            stroke="var(--ink-secondary)"
            tickLine={false}
            className="text-xs tabular-nums"
          />
          {/* Értékgörbénél nem kell 0-s alapvonal: az automatikus tartomány a változást mutatja. */}
          <YAxis
            domain={['auto', 'auto']}
            tickFormatter={(value: number) => formatCompact(value, 2)}
            stroke="var(--ink-secondary)"
            tickLine={false}
            axisLine={false}
            width={64}
            className="text-xs tabular-nums"
          />
          <Tooltip
            formatter={(value) => [formatMoney(Number(value), DEMO_BASE_CURRENCY), 'Érték']}
            labelFormatter={(label) => formatDate(String(label))}
            contentStyle={{
              background: 'var(--surface)',
              borderColor: 'var(--hairline)',
              color: 'var(--ink-primary)',
            }}
          />
          <Line
            type="monotone"
            dataKey="value"
            stroke="var(--series-1)"
            strokeWidth={2}
            dot={{ r: 4 }}
            activeDot={{ r: 6 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
