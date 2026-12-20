import { Clock } from 'lucide-react';

interface StaleDataBannerProps {
  /** Már formázott időpont, pl. „2026. 12. 14. 16:04”. */
  lastFetchedAt: string;
}

/** Elavult adat jelzése a fejlécben (09_UI_UX_DESIGN.md 8. fejezet): mi a helyzet és mit tehetsz. */
export function StaleDataBanner({ lastFetchedAt }: StaleDataBannerProps) {
  return (
    <div
      role="status"
      data-testid="stale-data-banner"
      className="flex items-start gap-2 rounded-md border border-status-warning px-3 py-2 text-sm text-ink"
    >
      <Clock className="mt-0.5 size-4 shrink-0 text-status-warning" aria-hidden="true" />
      <p>
        Az árfolyam elavult – utolsó sikeres lekérés: {lastFetchedAt}. A „Frissítés” gomb
        újrapróbálja (a napi kvóta erejéig).
      </p>
    </div>
  );
}
