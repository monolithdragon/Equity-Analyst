import type { MetricTableView } from '@/application/dto/stock-analysis-view-model';
import { providerLabel } from '@/features/instruments/provider-labels';
import { PeriodToggle } from './period-toggle';
import { StatementBarChart } from './statement-bar-chart';
import { StatementTable } from './statement-table';

export const BALANCE_SHEET_PERIODS: readonly ('FY' | 'Q')[] = ['FY', 'Q'];
/** A forrásoldal két része: összegük az összes eszköz (S-16 = S-17 + S-18). */
const STACK_ROWS = ['total_liabilities', 'total_equity'] as const;

/**
 * Mérleg fül (T-07-07, FR-STK-05): a forrásoldal halmozott oszlopon (kötelezettség + saját tőke), mérlegtáblázat
 * a pénzeszközzel, az adósságokkal, a nettó adóssággal és az adósság/saját tőke aránnyal.
 */
export function StockBalanceSheet({
  table,
  basePath,
}: {
  table: MetricTableView;
  basePath: string;
}) {
  const series = STACK_ROWS.flatMap((id) => {
    const row = table.rows.find((item) => item.id === id);
    return row ? [{ id, labelHu: row.labelHu, values: row.cells.map((cell) => cell.value) }] : [];
  });
  const currency = table.columns[0]?.currency;
  const hasChartData = series.some((item) => item.values.some((value) => value !== null));
  return (
    <section aria-labelledby="balance-title" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="balance-title" className="text-xl font-semibold text-ink">
          Mérleg
        </h2>
        <PeriodToggle
          basePath={basePath}
          active={table.periodType}
          allowed={BALANCE_SHEET_PERIODS}
        />
      </div>
      {currency && hasChartData ? (
        <StatementBarChart
          title="Forrásoldal: kötelezettségek és saját tőke"
          columns={table.columns}
          series={series}
          currency={currency}
          sourceHu={table.provenance ? providerLabel(table.provenance.providerId) : '—'}
          stacked
        />
      ) : null}
      <StatementTable table={table} caption="Mérleg (fordulónapi állomány)" />
      {table.columns.length > 0 ? (
        <p className="text-xs text-ink-muted">
          Nettó adósság = teljes adósság − pénzeszközök (S-19); negatív értéke nettó pénzeszközt
          jelent (S-20). A teljes adósság a rövid és a hosszú lejáratú adósság összege, lízing
          nélkül.
        </p>
      ) : null}
    </section>
  );
}
