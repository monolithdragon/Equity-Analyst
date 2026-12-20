import { Badge } from '@/components/ui/badge';
import { MissingValue } from './missing-value';

export type DisplayStatus =
  'actual' | 'estimate' | 'derived' | 'user_input' | 'missing' | 'not_meaningful';

const STATUS_BADGES: Partial<Record<DisplayStatus, string>> = {
  estimate: 'Becslés',
  derived: 'Számított',
  user_input: 'Saját adat',
};

interface ValueWithStatusProps {
  /** Formázott érték; null = hiányzó adat. */
  value: string | null;
  status: DisplayStatus;
  /** Hiányzó / nem értelmezhető állapot oka (súgóként jelenik meg). */
  reason?: string;
  /** `false`: az állapotjelvény máshol (pl. a táblázat sorcímkéjénél) jelenik meg. */
  showBadge?: boolean;
}

/** Az adatőszinteségi szabály központi megvalósítása: hiányzó → „—”, nem értelmezhető → „N/É”. */
export function ValueWithStatus({ value, status, reason, showBadge = true }: ValueWithStatusProps) {
  // Előbb az N/É: a nem értelmezhető mutatónak nincs értéke (null), mégsem hiányzó adat.
  if (status === 'not_meaningful') {
    const text = reason ?? 'Nem értelmezhető';
    return (
      <span className="text-ink-muted" title={text}>
        N/É<span className="sr-only"> – {text}</span>
      </span>
    );
  }
  if (status === 'missing' || value === null) {
    return <MissingValue reason={reason ?? 'Nincs adat'} />;
  }
  const badge = showBadge ? STATUS_BADGES[status] : undefined;
  return (
    <span className="inline-flex items-center gap-2">
      <span className="tabular-nums">{value}</span>
      {badge ? (
        <Badge variant="outline" className="text-xs font-normal">
          {badge}
        </Badge>
      ) : null}
    </span>
  );
}
