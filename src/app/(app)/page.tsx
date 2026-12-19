import { TriangleAlert } from 'lucide-react';
import type { Metadata } from 'next';
import { ChartContainer } from '@/components/data-display/chart-container';
import { type DeltaDirection, DeltaValue } from '@/components/data-display/delta-value';
import { StatTile } from '@/components/data-display/stat-tile';
import { DemoBadge } from '@/components/feedback/demo-badge';
import { PageHeader } from '@/components/layout/page-header';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { DemoPortfolioChart } from '@/features/dashboard/components/demo-portfolio-chart';
import {
  DEMO_ALERTS,
  DEMO_BASE_CURRENCY,
  DEMO_BOTTOM_POSITIONS,
  DEMO_KPIS,
  DEMO_PORTFOLIO_SERIES,
  DEMO_TOP_POSITIONS,
} from '@/features/dashboard/demo-data';
import { formatDate, formatMoney, formatPercent } from '@/lib/format';

export const metadata: Metadata = { title: 'Áttekintés' };

/** Csak a DEMO-számokhoz. A Phase 05-től az irány a domain réteg Decimal-előjeléből jön. */
function directionOf(value: number): DeltaDirection {
  if (value > 0) return 'up';
  if (value < 0) return 'down';
  return 'flat';
}

const POSITION_BLOCKS = [
  { title: 'Legjobban teljesítő pozíciók', rows: DEMO_TOP_POSITIONS },
  { title: 'Legrosszabbul teljesítő pozíciók', rows: DEMO_BOTTOM_POSITIONS },
] as const;

export default function DashboardPage() {
  return (
    <>
      <PageHeader
        title="Áttekintés"
        description="Portfólió, figyelmeztetések és piaci összefoglaló."
        badges={<DemoBadge />}
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="md:col-span-2">
          <StatTile
            size="hero"
            label="Portfólió értéke"
            value={formatMoney(DEMO_KPIS.totalValue, DEMO_BASE_CURRENCY)}
            delta={
              <DeltaValue
                direction={directionOf(DEMO_KPIS.dailyChange)}
                text={`${formatMoney(DEMO_KPIS.dailyChange, DEMO_BASE_CURRENCY)} (${formatPercent(DEMO_KPIS.dailyChangePct, { signDisplay: 'exceptZero' })})`}
              />
            }
            footnote={<DemoBadge />}
          />
        </div>
        <StatTile
          label="Teljes hozam (TWR)"
          value={formatPercent(DEMO_KPIS.twr)}
          footnote={<DemoBadge />}
        />
        <StatTile
          label="Nem realizált nyereség"
          value={formatMoney(DEMO_KPIS.unrealizedGain, DEMO_BASE_CURRENCY)}
          footnote={<DemoBadge />}
        />
      </div>

      <div className="mt-4">
        <ChartContainer
          title="Portfólió értéke"
          summary="Demó portfólió havi értéke 2026 júliusa és decembere között, 10,0 és 10,7 millió forint között."
          badges={<DemoBadge />}
          chart={<DemoPortfolioChart />}
          table={
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Dátum</TableHead>
                  <TableHead className="text-right">Érték</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {DEMO_PORTFOLIO_SERIES.map((point) => (
                  <TableRow key={point.date}>
                    <TableCell className="tabular-nums">{formatDate(point.date)}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(point.value, DEMO_BASE_CURRENCY)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          }
        />
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {POSITION_BLOCKS.map((block) => (
          <section
            key={block.title}
            className="rounded-xl border border-hairline bg-surface p-4"
            aria-label={block.title}
          >
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-medium text-ink-muted">{block.title}</h2>
              <DemoBadge />
            </div>
            <Table>
              <TableBody>
                {block.rows.map((row) => (
                  <TableRow key={row.name}>
                    <TableCell>{row.name}</TableCell>
                    <TableCell className="text-right">
                      <DeltaValue
                        direction={directionOf(row.returnPct)}
                        text={formatPercent(row.returnPct, { signDisplay: 'exceptZero' })}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </section>
        ))}
      </div>

      <section
        className="mt-4 rounded-xl border border-hairline bg-surface p-4"
        aria-label="Figyelmeztetések"
      >
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-medium text-ink-muted">Figyelmeztetések</h2>
          <DemoBadge />
        </div>
        <ul className="space-y-3">
          {DEMO_ALERTS.map((alert) => (
            <li key={alert.id} className="flex gap-3">
              <TriangleAlert
                className="mt-0.5 size-4 shrink-0 text-status-warning"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-medium text-ink">{alert.title}</p>
                <p className="text-sm text-ink-muted">{alert.description}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
