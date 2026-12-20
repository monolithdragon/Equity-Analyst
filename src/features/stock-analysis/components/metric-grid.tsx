import type { MetricView } from '@/application/dto/stock-analysis-view-model';
import { MetricCard } from './metric-card';

/** Mutatók kártyarácsban (09_UI_UX_DESIGN.md 10.: ≥ 1280 px 4, közepes 2–3, mobilon 1 oszlop). */
export function MetricGrid({ metrics, label }: { metrics: readonly MetricView[]; label: string }) {
  return (
    <ul aria-label={label} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {metrics.map((metric) => (
        <li key={metric.id}>
          <MetricCard metric={metric} />
        </li>
      ))}
    </ul>
  );
}
