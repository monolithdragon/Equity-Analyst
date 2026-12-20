import type { FxNoteView } from '@/application/dto/stock-analysis-view-model';
import { formatDate, formatMoney, formatNumber } from '@/lib/format';

/**
 * Devizaátváltás jelölése (09_UI_UX_DESIGN.md 5. fejezet, FR-STK-11):
 * „Eredeti: 1 234,56 USD · árfolyam 360,50 (ECB (Frankfurter), 2026. 12. 18.)”.
 */
export function FxNote({ note }: { note: FxNoteView }) {
  return (
    <p className="text-xs text-ink-muted" data-testid="fx-note">
      Eredeti: {formatMoney(note.originalValue, note.originalCurrency)} · árfolyam{' '}
      {formatNumber(note.rate, { decimals: 4 })} {note.originalCurrency}→{note.convertedCurrency} (
      {note.source}, {formatDate(note.rateDate)})
    </p>
  );
}
