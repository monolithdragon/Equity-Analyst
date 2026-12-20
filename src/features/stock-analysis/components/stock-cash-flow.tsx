import type { MetricTableView, MetricView } from '@/application/dto/stock-analysis-view-model';
import { providerLabel } from '@/features/instruments/provider-labels';
import { MetricCard } from './metric-card';
import { PeriodToggle } from './period-toggle';
import { StatementBarChart } from './statement-bar-chart';
import { StatementTable } from './statement-table';

export const CASH_FLOW_PERIODS: readonly ('FY' | 'Q' | 'TTM')[] = ['FY', 'Q', 'TTM'];
const CHART_ROWS = ['operating_cash_flow', 'capex', 'free_cash_flow'] as const;

/**
 * Cash flow fül (T-07-08, FR-STK-06): működési cash flow, CapEx és FCF oszlopon; FCF-változatok táblázatban;
 * a jelenlegi FCF-hozam (S-29) kártyán – ugyanaz, mint az Értékeltség fülön.
 */
export function StockCashFlow({
  table,
  fcfYield,
  basePath,
}: {
  table: MetricTableView;
  fcfYield: MetricView;
  basePath: string;
}) {
  const series = CHART_ROWS.flatMap((id) => {
    const row = table.rows.find((item) => item.id === id);
    return row ? [{ id, labelHu: row.labelHu, values: row.cells.map((cell) => cell.value) }] : [];
  });
  const currency = table.columns[0]?.currency;
  const hasChartData = series.some((item) => item.values.some((value) => value !== null));
  return (
    <section aria-labelledby="cash-flow-title" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="cash-flow-title" className="text-xl font-semibold text-ink">
          Cash flow
        </h2>
        <PeriodToggle basePath={basePath} active={table.periodType} allowed={CASH_FLOW_PERIODS} />
      </div>
      {table.periodType === 'Q' && table.columns.length > 0 ? (
        <p className="text-sm text-ink-muted" data-testid="ytd-note">
          A SEC-bejelentések a negyedéves cash flow-t az év elejétől halmozva közlik; ezekből csak a
          valódi háromhavi (jellemzően Q1) értékek látszanak, a többi negyedév „—”.
        </p>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-[1fr_16rem]">
        {currency && hasChartData ? (
          <StatementBarChart
            title="Működési cash flow, CapEx és szabad cash flow"
            columns={table.columns}
            series={series}
            currency={currency}
            sourceHu={table.provenance ? providerLabel(table.provenance.providerId) : '—'}
          />
        ) : (
          <div />
        )}
        <MetricCard metric={fcfYield} />
      </div>
      <StatementTable table={table} caption="Cash flow" />
      {table.columns.length > 0 ? (
        <p className="text-xs text-ink-muted">
          FCF = működési cash flow − CapEx (S-24, egyszerűsített: nem azonos az FCFF-fel és az
          FCFE-vel). Az adósságtörlesztés utáni változat a bruttó törlesztést vonja le (S-28).
        </p>
      ) : null}
    </section>
  );
}
