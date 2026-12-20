import type { MetricView, ValuationView } from '@/application/dto/stock-analysis-view-model';
import { ProvenanceBadge } from '@/components/data-display/provenance-badge';
import { ValueWithStatus } from '@/components/data-display/value-with-status';
import { EmptyState } from '@/components/feedback/empty-state';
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
import { formatDate } from '@/lib/format';
import { formatMetricValue } from '../format-metric';
import { FxNote } from './fx-note';
import { MetricFormulaInfo } from './metric-formula-info';

function Note({ metric }: { metric: MetricView }) {
  const showsReason = metric.status === 'missing' || metric.status === 'not_meaningful';
  return (
    <div className="space-y-1 text-xs text-ink-muted">
      {showsReason && metric.reasonHu ? <p>{metric.reasonHu}</p> : null}
      {metric.warnings.map((warning) => (
        <p key={warning.code}>⚠ {warning.messageHu}</p>
      ))}
      {metric.fxNotes.map((note) => (
        <FxNote key={note.inputName} note={note} />
      ))}
    </div>
  );
}

/**
 * Értékeltség fül (T-07-09, FR-STK-07, FR-STK-11): a jelenlegi ár-alapú mutatók táblázatban – érték állapottal
 * (negatív EPS mellett „N/É” az okkal), az időszaki alap, figyelmeztetések, devizaátváltás és forrás.
 */
export function StockValuation({ valuation }: { valuation: ValuationView }) {
  const hasAnyValue = valuation.metrics.some((metric) => metric.value !== null);
  return (
    <section aria-labelledby="valuation-title" className="space-y-4">
      <div className="space-y-1">
        <h2 id="valuation-title" className="text-xl font-semibold text-ink">
          Értékeltség
        </h2>
        <p className="text-sm text-ink-muted" data-testid="earnings-basis">
          Az eredmény-alapú mutatók alapja: {valuation.earningsBasisHu ?? 'nincs tárolt kimutatás'}.
          Az ár a legutóbbi tárolt árfolyam; eltérő kimutatás-pénznemnél a kimutatás értéke
          ECB-árfolyamon átváltva.
        </p>
      </div>
      {!hasAnyValue ? (
        <EmptyState
          title="Nincs számolható értékeltségi mutató"
          description="Hiányzik az árfolyam vagy a kimutatás. A „Frissítés” újrapróbálja; az egyes mutatók oka a táblázatban látható."
        />
      ) : null}
      <Table data-testid="valuation-table">
        <TableCaption className="text-left text-xs">
          Jelenlegi értékeltség – minden mutató a képletgyűjtemény azonosítójával (S-xx, X-xx).
        </TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead scope="col">Mutató</TableHead>
            <TableHead scope="col" className="text-right">
              Érték
            </TableHead>
            <TableHead scope="col">Alap</TableHead>
            <TableHead scope="col">Megjegyzés</TableHead>
            <TableHead scope="col">Forrás</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {valuation.metrics.map((metric) => (
            <TableRow key={metric.id} data-metric={metric.id} data-status={metric.status}>
              <TableHead scope="row" className="font-normal text-ink">
                {metric.labelHu}
                {metric.formula ? (
                  <span className="ml-2 text-xs text-ink-muted">{metric.formula.id}</span>
                ) : null}
                <span className="ml-1 inline-block align-middle">
                  <MetricFormulaInfo metric={metric} />
                </span>
              </TableHead>
              <TableCell className="text-right text-base font-medium tabular-nums">
                {/* Az ok a Megjegyzés oszlopban látható – itt nem ismételjük (képernyőolvasón se kétszer). */}
                <ValueWithStatus
                  value={formatMetricValue(metric, { compact: true })}
                  status={metric.status}
                />
              </TableCell>
              <TableCell className="text-xs text-ink-muted">{metric.basisHu ?? '—'}</TableCell>
              <TableCell className="max-w-md whitespace-normal">
                <Note metric={metric} />
              </TableCell>
              <TableCell className="whitespace-normal">
                {metric.provenance ? (
                  <ProvenanceBadge
                    source={providerLabel(metric.provenance.providerId)}
                    asOf={formatDate(
                      (metric.provenance.asOf ?? metric.provenance.fetchedAt).slice(0, 10),
                    )}
                    detail={QUALITY_LABELS[metric.provenance.quality]}
                  />
                ) : (
                  <span className="text-xs text-ink-muted">—</span>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  );
}
