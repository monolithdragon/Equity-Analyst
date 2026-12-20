'use client';

import { Info } from 'lucide-react';
import type { ReactNode } from 'react';
import type { MetricView } from '@/application/dto/stock-analysis-view-model';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { formatCompact, formatDate, formatDateTime, formatMoney, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

const STATUS_HU: Readonly<Record<MetricView['status'], string>> = {
  actual: 'A forrás által közölt érték',
  derived: 'Számított érték',
  estimate: 'Becslés',
  missing: 'Nincs adat',
  not_meaningful: 'Nem értelmezhető (N/É)',
};

const DELAY_HU: Readonly<Record<string, string>> = {
  realtime: 'valós idejű',
  delayed: 'késleltetett',
  end_of_day: 'napvégi',
  periodic: 'időszakos (kimutatás)',
};

/** Egy bemenet formázása: nagy szám rövidítve, kicsi legfeljebb 6 tizedesig (csak megjelenítés). */
function formatInput(value: string): string {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return value;
  if (Math.abs(numeric) >= 1e6) return formatCompact(value);
  const decimals = value.includes('.') ? Math.min(value.split('.')[1]?.length ?? 0, 6) : 0;
  return formatNumber(value, { decimals });
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(7rem,auto)_1fr] gap-x-3 gap-y-0.5">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="break-words text-ink">{children}</dd>
    </div>
  );
}

export interface FormulaInfoProps {
  readonly metric: MetricView;
  /** A szolgáltató megjelenített neve (pl. „SEC EDGAR”) – a hívó oldja fel. */
  readonly sourceLabel: string | null;
  /** A minőségi szint felirata (pl. „A – hivatalos bejelentés”). */
  readonly qualityLabel: string | null;
  /**
   * `icon`: ⓘ gomb (kártyán, sorcímke mellett); `value`: maga a megjelenített érték a gomb (táblázatcellában,
   * hogy ne legyen cellánként külön ikon).
   */
  readonly variant?: 'icon' | 'value';
  /** `value` változatnál a gomb tartalma (a formázott érték állapottal). */
  readonly children?: ReactNode;
}

/**
 * Képlet és forrás súgó (T-07-10, FR-STK-10): név, leírás, képlet, a ténylegesen felhasznált bemenetek, az alap,
 * figyelmeztetések, devizaátváltás és a forrás részletei (szolgáltató, minőség, érvényesség, lekérés, hivatkozás,
 * forrássor). Kattintásra / Enterre nyílik, Esc zárja (Radix Popover).
 */
export function FormulaInfo({
  metric,
  sourceLabel,
  qualityLabel,
  variant = 'icon',
  children,
}: FormulaInfoProps) {
  const { formula, provenance } = metric;
  const title = formula
    ? `${formula.nameHu}${formula.abbreviation ? ` (${formula.abbreviation})` : ''}`
    : metric.labelHu;
  return (
    <Popover>
      <PopoverTrigger asChild>
        {variant === 'icon' ? (
          <button
            type="button"
            aria-label={`Képlet és forrás: ${metric.labelHu}`}
            data-testid="formula-info-trigger"
            className="inline-flex size-6 items-center justify-center rounded-md text-ink-muted hover:text-ink focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <Info className="size-4" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            aria-label={`${metric.labelHu}${metric.basisHu ? `, ${metric.basisHu}` : ''} – képlet és forrás`}
            data-testid="formula-info-trigger"
            className={cn(
              'rounded-sm underline decoration-ink-muted/60 decoration-dotted underline-offset-4 hover:decoration-ink focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
            )}
          >
            {children}
          </button>
        )}
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[26rem] max-w-[calc(100vw-2rem)] gap-3 text-xs"
        data-testid="formula-info"
      >
        <div className="space-y-1">
          <p className="text-sm font-semibold text-ink">
            {title}
            {formula ? <span className="ml-2 font-normal text-ink-muted">{formula.id}</span> : null}
          </p>
          <p className="text-ink-muted">{STATUS_HU[metric.status]}</p>
          {formula ? <p className="text-ink">{formula.descriptionHu}</p> : null}
          {formula ? (
            <p className="rounded bg-muted px-2 py-1 font-mono text-[11px] text-ink">
              {formula.formulaText}
            </p>
          ) : null}
        </div>

        {metric.reasonHu ? <p className="text-ink">{metric.reasonHu}</p> : null}

        {metric.inputs.length > 0 ? (
          <div className="space-y-1">
            <p className="font-medium text-ink">Felhasznált bemenetek</p>
            <dl className="space-y-0.5" data-testid="formula-inputs">
              {metric.inputs.map((input) => (
                <Row key={input.name} label={input.labelHu}>
                  {input.value === null ? (
                    <span className="text-ink-muted">— (nincs adat)</span>
                  ) : (
                    <span className="tabular-nums">{formatInput(input.value)}</span>
                  )}
                </Row>
              ))}
            </dl>
            {metric.currency ? (
              <p className="text-ink-muted">Pénzösszegek: {metric.currency}.</p>
            ) : null}
          </div>
        ) : null}

        {metric.basisHu || metric.warnings.length > 0 || metric.fxNotes.length > 0 ? (
          <div className="space-y-1">
            {metric.basisHu ? <p className="text-ink">Alap: {metric.basisHu}</p> : null}
            {metric.warnings.map((warning) => (
              <p key={warning.code} className="text-ink">
                ⚠ {warning.messageHu}
              </p>
            ))}
            {metric.fxNotes.map((note) => (
              <p key={note.inputName} className="text-ink" data-testid="formula-fx">
                Átváltva: {formatMoney(note.originalValue, note.originalCurrency)} → árfolyam{' '}
                {formatNumber(note.rate, { decimals: 4 })} {note.originalCurrency}→
                {note.convertedCurrency} ({note.source}, {formatDate(note.rateDate)})
              </p>
            ))}
          </div>
        ) : null}

        {provenance ? (
          <div className="space-y-1 border-t border-hairline pt-2">
            <p className="font-medium text-ink">Forrás</p>
            <dl className="space-y-0.5" data-testid="formula-provenance">
              <Row label="Szolgáltató">{sourceLabel ?? provenance.providerId}</Row>
              {qualityLabel ? <Row label="Minőség">{qualityLabel}</Row> : null}
              {provenance.asOf ? (
                <Row label="Érvényes">{formatDate(provenance.asOf.slice(0, 10))}</Row>
              ) : null}
              <Row label="Lekérve">{formatDateTime(provenance.fetchedAt)}</Row>
              {provenance.delay ? (
                <Row label="Adat jellege">{DELAY_HU[provenance.delay] ?? provenance.delay}</Row>
              ) : null}
              {provenance.sourceRef ? <Row label="Hivatkozás">{provenance.sourceRef}</Row> : null}
              {provenance.lineSource ? <Row label="Forrássor">{provenance.lineSource}</Row> : null}
            </dl>
          </div>
        ) : (
          <p className="border-t border-hairline pt-2 text-ink-muted">Nincs forrásadat.</p>
        )}
      </PopoverContent>
    </Popover>
  );
}
