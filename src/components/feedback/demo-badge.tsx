import { TriangleAlert } from 'lucide-react';

interface DemoBadgeProps {
  kind?: 'DEMO' | 'MOCK';
}

const LABELS: Record<NonNullable<DemoBadgeProps['kind']>, string> = {
  DEMO: 'DEMO – nem valós adat',
  MOCK: 'MOCK – tesztadat',
};

export function DemoBadge({ kind = 'DEMO' }: DemoBadgeProps) {
  return (
    <span
      data-testid="demo-badge"
      data-kind={kind}
      className="inline-flex items-center gap-1 rounded-md border border-status-warning px-2 py-0.5 text-xs font-semibold text-ink"
    >
      <TriangleAlert className="size-3.5 text-status-warning" aria-hidden="true" />
      {LABELS[kind]}
    </span>
  );
}
