interface ProvenanceBadgeProps {
  /** Szolgáltató megjelenített neve, pl. "SEC EDGAR". */
  source: string;
  /** Már formázott dátum, pl. "2026. 12. 18." */
  asOf: string;
  detail?: string;
}

/** Az adat eredete: forrás és lekérdezési idő (minden külső adatnál kötelező). */
export function ProvenanceBadge({ source, asOf, detail }: ProvenanceBadgeProps) {
  return (
    <span className="text-xs text-ink-muted" title={detail}>
      Forrás: {source} · {asOf}
    </span>
  );
}
