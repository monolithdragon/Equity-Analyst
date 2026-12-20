import type { ReactNode } from 'react';
import type { MetricView } from '@/application/dto/stock-analysis-view-model';
import { FormulaInfo } from '@/components/data-display/formula-info';
import { providerLabel, QUALITY_LABELS } from '@/features/instruments/provider-labels';

/** A `FormulaInfo` a szolgáltató és a minőség feloldott feliratával (a közös komponens nem függ a feature-től). */
export function MetricFormulaInfo({
  metric,
  variant,
  children,
}: {
  metric: MetricView;
  variant?: 'icon' | 'value';
  children?: ReactNode;
}) {
  const provenance = metric.provenance;
  return (
    <FormulaInfo
      metric={metric}
      sourceLabel={provenance ? providerLabel(provenance.providerId) : null}
      qualityLabel={provenance ? (QUALITY_LABELS[provenance.quality] ?? null) : null}
      variant={variant}
    >
      {children}
    </FormulaInfo>
  );
}
