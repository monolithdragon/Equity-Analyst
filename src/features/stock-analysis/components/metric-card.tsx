import type { MetricView } from '@/application/dto/stock-analysis-view-model';
import { ProvenanceBadge } from '@/components/data-display/provenance-badge';
import { ValueWithStatus } from '@/components/data-display/value-with-status';
import { Card, CardContent } from '@/components/ui/card';
import { providerLabel, QUALITY_LABELS } from '@/features/instruments/provider-labels';
import { formatDate } from '@/lib/format';
import { formatMetricValue } from '../format-metric';
import { FxNote } from './fx-note';
import { MetricFormulaInfo } from './metric-formula-info';

/** A forrás dátuma: az érvényességi nap (időszak vége, árfolyam napja), ennek hiányában a lekérés napja. */
function provenanceDate(metric: MetricView): string | null {
  const date = metric.provenance?.asOf ?? metric.provenance?.fetchedAt ?? null;
  return date ? formatDate(date.slice(0, 10)) : null;
}

/**
 * Egy mutató kártyán: név, érték állapottal („—”, „N/É”, „Számított”, „Becslés”), időszaki alap, figyelmeztetések,
 * devizaátváltás és forrás. Csak megjelenít: minden szám a view modelből jön.
 */
export function MetricCard({ metric }: { metric: MetricView }) {
  const formatted = formatMetricValue(metric, { compact: true });
  const date = provenanceDate(metric);
  // A hiány / N/É oka látható sorban jelenik meg; a jelvény ne ismételje meg (képernyőolvasón se kétszer).
  const showsReason =
    (metric.status === 'missing' || metric.status === 'not_meaningful') && metric.reasonHu !== null;
  return (
    <Card size="sm" data-testid="metric-card" data-metric={metric.id} data-status={metric.status}>
      <CardContent className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-ink-muted">{metric.labelHu}</p>
          <MetricFormulaInfo metric={metric} />
        </div>
        <p className="text-xl font-semibold text-ink">
          <ValueWithStatus
            value={formatted}
            status={metric.status}
            reason={showsReason ? undefined : (metric.reasonHu ?? undefined)}
          />
        </p>
        {showsReason ? <p className="text-xs text-ink-muted">{metric.reasonHu}</p> : null}
        {metric.basisHu ? <p className="text-xs text-ink-muted">Alap: {metric.basisHu}</p> : null}
        {metric.warnings.map((warning) => (
          <p key={warning.code} className="text-xs text-ink-muted">
            ⚠ {warning.messageHu}
          </p>
        ))}
        {metric.fxNotes.map((note) => (
          <FxNote key={note.inputName} note={note} />
        ))}
        {metric.provenance && date ? (
          <ProvenanceBadge
            source={providerLabel(metric.provenance.providerId)}
            asOf={date}
            detail={QUALITY_LABELS[metric.provenance.quality]}
          />
        ) : null}
      </CardContent>
    </Card>
  );
}
