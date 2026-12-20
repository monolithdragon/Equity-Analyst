import type { MetricTableView, TableRowView } from '@/application/dto/stock-analysis-view-model';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { providerLabel } from '@/features/instruments/provider-labels';
import { PeriodToggle } from './period-toggle';
import { RatioLineChart } from './ratio-line-chart';
import { StatementTable } from './statement-table';

export const PROFITABILITY_PERIODS: readonly ('FY' | 'Q')[] = ['FY', 'Q'];
const MARGIN_ROWS = ['gross_margin', 'operating_margin', 'net_margin'] as const;
const RETURN_ROWS = ['roic', 'roe', 'roa'] as const;

function seriesOf(table: MetricTableView, ids: readonly string[]) {
  return ids.flatMap((id) => {
    const row = table.rows.find((item: TableRowView) => item.id === id);
    return row ? [{ id, labelHu: row.labelHu, values: row.cells.map((cell) => cell.value) }] : [];
  });
}

const hasValues = (series: ReturnType<typeof seriesOf>) =>
  series.some((item) => item.values.some((value) => value !== null));

/**
 * Profitabilitás fül (T-07-06, FR-STK-04): árrés-trend és – éves nézetben – megtérülési mutatók (ROIC, ROE, ROA)
 * két külön grafikonon (eltérő skála, egy tengely), táblázat, a ROIC dokumentált definíciója.
 */
export function StockProfitability({
  table,
  basePath,
}: {
  table: MetricTableView;
  basePath: string;
}) {
  const source = table.provenance ? providerLabel(table.provenance.providerId) : '—';
  const margins = seriesOf(table, MARGIN_ROWS);
  const returns = seriesOf(table, RETURN_ROWS);
  const roicFormula = table.rows.find((row) => row.id === 'roic')?.cells[0]?.formula ?? null;
  return (
    <section aria-labelledby="profitability-title" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="profitability-title" className="text-xl font-semibold text-ink">
          Profitabilitás
        </h2>
        <PeriodToggle
          basePath={basePath}
          active={table.periodType}
          allowed={PROFITABILITY_PERIODS}
        />
      </div>
      {table.periodType === 'Q' && table.columns.length > 0 ? (
        <p className="text-sm text-ink-muted">
          Negyedéves nézetben csak az árrések látszanak: a negyedéves ROIC / ROE / ROA nem
          évesített, ezért félrevezető lenne.
        </p>
      ) : null}
      <div className="grid gap-4 xl:grid-cols-2">
        {hasValues(margins) ? (
          <RatioLineChart
            title="Árrések"
            columns={table.columns}
            series={margins}
            sourceHu={source}
          />
        ) : null}
        {hasValues(returns) ? (
          <RatioLineChart
            title="Megtérülés"
            columns={table.columns}
            series={returns}
            sourceHu={source}
          />
        ) : null}
      </div>
      <StatementTable table={table} caption="Profitabilitás" />
      {roicFormula ? (
        <Card size="sm" data-testid="roic-definition">
          <CardHeader>
            <CardTitle>A ROIC definíciója ({roicFormula.id})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p className="font-mono text-xs">{roicFormula.formulaText}</p>
            <p className="text-ink-muted">
              {roicFormula.descriptionHu} Az EBIT az üzemi eredmény; a{' '}
              <span className="font-mono">t</span> az effektív adókulcs (X-15), ha 0 és 50% közé
              esik, különben a normalizált 21%. A befektetett tőke a nyitó és a záró érték átlaga;
              ha csak a záró ismert, azzal számolunk (a cellánál jelölve).
            </p>
          </CardContent>
        </Card>
      ) : null}
    </section>
  );
}
