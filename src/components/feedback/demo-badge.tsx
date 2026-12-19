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
      className="inline-flex items-center rounded-md border border-amber-500 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-900"
    >
      {LABELS[kind]}
    </span>
  );
}
