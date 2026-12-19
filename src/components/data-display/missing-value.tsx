interface MissingValueProps {
  reason?: string;
}

/** Hiányzó adat: „—”, a képernyőolvasónak és egérrámutatásra az ok. SOHA nem 0. */
export function MissingValue({ reason = 'Nincs adat' }: MissingValueProps) {
  return (
    <span className="text-ink-muted" title={reason}>
      <span aria-hidden="true">—</span>
      <span className="sr-only">{reason}</span>
    </span>
  );
}
