import type { MetricTableView, TablePeriodType } from '@/application/dto/stock-analysis-view-model';
import { providerLabel } from '@/features/instruments/provider-labels';
import { PeriodToggle } from './period-toggle';
import { StatementBarChart } from './statement-bar-chart';
import { StatementTable } from './statement-table';

/** A grafikon sorai (09_UI_UX_DESIGN.md 4.2: ≤ 3 sor). */
const CHART_ROWS = ['revenue', 'gross_profit', 'net_income'] as const;
export const FINANCIALS_PERIODS: readonly TablePeriodType[] = ['FY', 'Q', 'TTM'];

/** Pénzügyi kimutatások fül (T-07-04, FR-STK-02): időszakváltó, csoportosított oszlop, eredménykimutatás-táblázat. */
export function StockFinancials({ table, basePath }: { table: MetricTableView; basePath: string }) {
  const chartSeries = CHART_ROWS.flatMap((id) => {
    const row = table.rows.find((item) => item.id === id);
    return row ? [{ id, labelHu: row.labelHu, values: row.cells.map((cell) => cell.value) }] : [];
  });
  const currency = table.columns[0]?.currency;
  const hasChartData = chartSeries.some((item) => item.values.some((value) => value !== null));
  return (
    <section aria-labelledby="financials-title" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="financials-title" className="text-xl font-semibold text-ink">
          Eredménykimutatás
        </h2>
        <PeriodToggle basePath={basePath} active={table.periodType} allowed={FINANCIALS_PERIODS} />
      </div>
      {currency && hasChartData ? (
        <StatementBarChart
          title="Árbevétel, bruttó és nettó eredmény"
          columns={table.columns}
          series={chartSeries}
          currency={currency}
          sourceHu={table.provenance ? providerLabel(table.provenance.providerId) : '—'}
        />
      ) : null}
      <StatementTable table={table} caption="Eredménykimutatás" />
    </section>
  );
}
