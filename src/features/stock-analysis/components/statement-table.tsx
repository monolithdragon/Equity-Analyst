import type {
  MetricTableView,
  MetricView,
  PeriodColumnView,
} from '@/application/dto/stock-analysis-view-model';
import { ValueWithStatus } from '@/components/data-display/value-with-status';
import { EmptyState } from '@/components/feedback/empty-state';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { providerLabel, QUALITY_LABELS } from '@/features/instruments/provider-labels';
import { formatDate, formatDateTime } from '@/lib/format';
import { formatMetricValue } from '../format-metric';
import { MetricFormulaInfo } from './metric-formula-info';

const STANDARD_LABELS: Readonly<Record<string, string>> = {
  US_GAAP: 'US GAAP',
  IFRS: 'IFRS',
  OTHER: 'egyéb',
  UNKNOWN: 'ismeretlen standard',
};

/** A cella súgója: a forrás sora (pl. `us-gaap:Revenues`), a számítás alapja, a figyelmeztetések. */
function cellTitle(cell: MetricView): string | undefined {
  const parts = [
    cell.formula ? `${cell.formula.id} – ${cell.formula.nameHu}` : null,
    cell.provenance?.lineSource ? `Forrássor: ${cell.provenance.lineSource}` : null,
    ...cell.warnings.map((warning) => `⚠ ${warning.messageHu}`),
  ].filter((part): part is string => part !== null);
  return parts.length > 0 ? parts.join('\n') : undefined;
}

/**
 * Nem pozitív bázisú növekedés (S-09…S-11, `NEGATIVE_BASE`): a felület szöveget mutat, nem százalékot
 * (docs/06_FINANCIAL_FORMULAS.md S-09).
 */
const GROWTH_CONTEXT_HU: Readonly<Record<string, string>> = {
  TURNAROUND: 'Fordulat (veszteségből nyereség)',
  LOSS_NARROWED: 'Csökkenő veszteség',
  LOSS_WIDENED: 'Növekvő veszteség',
};

/** A sor jelvénye: „Számított”, ha minden értékkel bíró cella a domain számítása; „Becslés”, ha bármelyik becslés. */
function rowBadge(cells: readonly MetricView[]): string | null {
  const valued = cells.filter((cell) => cell.value !== null);
  if (valued.some((cell) => cell.status === 'estimate')) return 'Becslés';
  if (valued.length > 0 && valued.every((cell) => cell.status === 'derived')) return 'Számított';
  return null;
}

function ColumnHeader({ column }: { column: PeriodColumnView }) {
  return (
    <TableHead scope="col" className="text-right align-bottom">
      <span className="block font-medium text-ink">{column.labelHu}</span>
      <span className="block text-xs font-normal text-ink-muted">{formatDate(column.endDate)}</span>
      {column.isRestated ? (
        <Badge
          variant="outline"
          className="mt-1 text-xs font-normal"
          title="Egy felhasznált érték egy későbbi bejelentésben módosult; a legújabbat mutatjuk."
        >
          módosítva
        </Badge>
      ) : null}
    </TableHead>
  );
}

/**
 * Kimutatás / mutató táblázat (T-07-04…08): sorok × időszakok, a legrégebbi balra. A számok jobbra igazítva,
 * `tabular-nums`; pénzösszeg rövidítve, a pénznem a feliratban. A cella csak megjelenít – nem számol.
 */
export function StatementTable({
  table,
  caption,
  signed = false,
}: {
  table: MetricTableView;
  caption: string;
  /** Változás jellegű értékek (pl. növekedés): előjel a pozitív értéknél is (+12,34%). */
  signed?: boolean;
}) {
  if (table.columns.length === 0) {
    return (
      <EmptyState
        title="Nincs megjeleníthető időszak"
        description={table.emptyReasonHu ?? 'A forrás nem közölt adatot ehhez a nézethez.'}
      />
    );
  }
  const currencies = [...new Set(table.columns.map((column) => column.currency))];
  const standards = [
    ...new Set(
      table.columns.map(
        (column) => STANDARD_LABELS[column.accountingStandard] ?? column.accountingStandard,
      ),
    ),
  ];
  const source = table.provenance;
  return (
    <Table data-testid="statement-table" data-period={table.periodType}>
      <TableCaption className="text-left text-xs">
        {caption} · Pénznem: {currencies.join(', ')} · {standards.join(', ')}
        {source
          ? ` · Forrás: ${providerLabel(source.providerId)} (${QUALITY_LABELS[source.quality]}), lekérve: ${formatDateTime(source.fetchedAt)}`
          : ''}
      </TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead scope="col">Tétel</TableHead>
          {table.columns.map((column) => (
            <ColumnHeader key={column.key} column={column} />
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {table.rows.map((row) => (
          <TableRow key={row.id} data-row={row.id}>
            <TableHead scope="row" className="font-normal text-ink">
              {row.labelHu}
              {rowBadge(row.cells) ? (
                <Badge variant="outline" className="ml-2 text-xs font-normal">
                  {rowBadge(row.cells)}
                </Badge>
              ) : null}
            </TableHead>
            {row.cells.map((cell, index) => (
              <TableCell
                key={table.columns[index]?.key ?? index}
                className="text-right tabular-nums"
                title={cellTitle(cell)}
                data-status={cell.status}
              >
                {cell.context && GROWTH_CONTEXT_HU[cell.context] ? (
                  <span
                    className="text-ink-muted"
                    data-context={cell.context}
                    title={cell.reasonHu ?? undefined}
                  >
                    {GROWTH_CONTEXT_HU[cell.context]}
                  </span>
                ) : (
                  <MetricFormulaInfo metric={cell} variant="value">
                    <ValueWithStatus
                      value={formatMetricValue(cell, {
                        compact: true,
                        omitCurrency: true,
                        signed: signed && cell.unit === 'ratio',
                      })}
                      status={cell.status}
                      reason={cell.reasonHu ?? undefined}
                      showBadge={false}
                    />
                  </MetricFormulaInfo>
                )}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
