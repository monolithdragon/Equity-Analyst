import type { GrowthView } from '@/application/dto/stock-analysis-view-model';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { providerLabel } from '@/features/instruments/provider-labels';
import { formatNumber } from '@/lib/format';
import { PeriodToggle } from './period-toggle';
import { StatementBarChart } from './statement-bar-chart';
import { StatementTable } from './statement-table';

const CHART_ROWS = ['revenue_growth', 'net_income_growth', 'eps_growth'] as const;
export const GROWTH_PERIODS: readonly ('FY' | 'Q')[] = ['FY', 'Q'];

const multiple = (value: string) => `${formatNumber(value, { decimals: 2 })}×`;

/**
 * Növekedés fül (T-07-05, FR-STK-03): az előző összevethető időszakhoz mért növekedés (éves: előző év,
 * negyedéves: előző év azonos negyedéve), előjeles oszlopdiagram, táblázat, a DOL (S-46) összefoglalója.
 */
export function StockGrowth({ growth, basePath }: { growth: GrowthView; basePath: string }) {
  const { table, operatingLeverageSummary: dol } = growth;
  const series = CHART_ROWS.flatMap((id) => {
    const row = table.rows.find((item) => item.id === id);
    return row ? [{ id, labelHu: row.labelHu, values: row.cells.map((cell) => cell.value) }] : [];
  });
  const hasChartData = series.some((item) => item.values.some((value) => value !== null));
  return (
    <section aria-labelledby="growth-title" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="growth-title" className="text-xl font-semibold text-ink">
          Növekedés
        </h2>
        <PeriodToggle basePath={basePath} active={table.periodType} allowed={GROWTH_PERIODS} />
      </div>
      <p className="text-sm text-ink-muted">
        {table.periodType === 'Q'
          ? 'Az előző év azonos negyedévéhez képest.'
          : 'Az előző pénzügyi évhez képest. Az EPS a részvényfelosztásokra igazítva (X-16).'}
      </p>
      {hasChartData ? (
        <StatementBarChart
          title="Árbevétel-, nettóeredmény- és EPS-növekedés"
          columns={table.columns}
          series={series}
          currency={table.columns[0]?.currency ?? ''}
          sourceHu={table.provenance ? providerLabel(table.provenance.providerId) : '—'}
          valueKind="ratio"
        />
      ) : null}
      <StatementTable table={table} caption="Növekedés" signed />
      {table.periodType === 'FY' && table.columns.length > 0 ? (
        <Card size="sm" data-testid="dol-summary">
          <CardHeader>
            <CardTitle>Működési tőkeáttétel (DOL, S-46) – összefoglaló</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            {dol ? (
              <>
                <p>
                  Medián: <span className="font-semibold tabular-nums">{multiple(dol.median)}</span>
                  {' · '}tartomány:{' '}
                  <span className="tabular-nums">
                    {multiple(dol.min)} – {multiple(dol.max)}
                  </span>
                </p>
                <p className="text-ink-muted">
                  {dol.validPairCount} érvényes évpárból. A DOL azt mutatja, hányszorosan mozdul az
                  üzemi eredmény az árbevétel változására.
                </p>
              </>
            ) : (
              <p className="text-ink-muted">
                Az összefoglalóhoz legalább 3 érvényes évpár kell (pozitív bázis, legalább 1%-os
                árbevétel-változás).
              </p>
            )}
          </CardContent>
        </Card>
      ) : null}
    </section>
  );
}
