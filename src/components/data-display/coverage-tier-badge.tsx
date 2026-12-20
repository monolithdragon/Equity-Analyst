import { Badge } from '@/components/ui/badge';

const TIERS = {
  1: {
    label: '1. lefedettségi szint',
    description: 'Hivatalos bejelentésből éves és negyedéves kimutatás, árfolyam.',
  },
  2: {
    label: '2. lefedettségi szint',
    description: 'Részleges fundamentumok (pl. csak éves kimutatás), árfolyam.',
  },
  3: {
    label: '3. lefedettségi szint',
    description: 'Csak árfolyam és alapadatok – kimutatás nem érhető el.',
  },
} as const;

/** Az instrumentum adatlefedettsége (docs/00 2. fejezet): a szint mellett szöveges magyarázat is. */
export function CoverageTierBadge({ tier }: { tier: 1 | 2 | 3 | null }) {
  if (tier === null) {
    return (
      <Badge variant="outline" title="Még nincs tárolt adat ehhez az instrumentumhoz.">
        Nincs adat
      </Badge>
    );
  }
  const { label, description } = TIERS[tier];
  return (
    <Badge variant="outline" title={description} data-testid="coverage-tier" data-tier={tier}>
      {label}
      <span className="sr-only"> – {description}</span>
    </Badge>
  );
}
