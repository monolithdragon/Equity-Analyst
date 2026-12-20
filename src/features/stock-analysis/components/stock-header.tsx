import type { StockHeaderView } from '@/application/dto/stock-analysis-view-model';
import { CoverageTierBadge } from '@/components/data-display/coverage-tier-badge';
import { DeltaValue } from '@/components/data-display/delta-value';
import { MissingValue } from '@/components/data-display/missing-value';
import { ProvenanceBadge } from '@/components/data-display/provenance-badge';
import { StaleDataBanner } from '@/components/data-display/stale-data-banner';
import { ValueWithStatus } from '@/components/data-display/value-with-status';
import { DemoBadge } from '@/components/feedback/demo-badge';
import { Button } from '@/components/ui/button';
import { providerLabel } from '@/features/instruments/provider-labels';
import { RefreshButton } from '@/features/instruments/refresh-button';
import { formatDate, formatDateTime } from '@/lib/format';
import { formatMetricValue } from '../format-metric';

const DELAY_LABELS = {
  realtime: 'Valós idejű adat',
  delayed: 'Késleltetett adat',
  end_of_day: 'Napvégi adat',
  periodic: 'Időszakos adat',
} as const;

/** A napi változás iránya az előjelből (csak megjelenítés: a változást a view model számolta). */
function direction(value: string): 'up' | 'down' | 'flat' {
  if (/^-/.test(value)) return 'down';
  return /^0(\.0*)?$/.test(value) ? 'flat' : 'up';
}

/** A Phase 11-ig letiltott gomb, látható magyarázattal (a letiltott gomb nem kap fókuszt, ezért a szöveg mellette van). */
function PlannedButton({ label }: { label: string }) {
  return (
    <span title="A Phase 11-ben (portfólió és figyelőlista) készül el.">
      <Button variant="outline" size="sm" disabled aria-describedby="planned-phase-11">
        {label}
      </Button>
    </span>
  );
}

/**
 * A részvényoldal fejléce (T-07-02, 09_UI_UX_DESIGN.md 4.2): név, ticker, tőzsde, pénznem, ár, napi változás,
 * lefedettségi szint, frissesség, „Frissítés”; a „Figyelőlistára” és „Portfólióhoz” a Phase 11-ig letiltva.
 */
export function StockHeader({ header, mock }: { header: StockHeaderView; mock: boolean }) {
  const { listing, price, dailyChange } = header;
  const isin = header.identifiers.find((identifier) => identifier.idType === 'ISIN')?.value;
  const priceText = formatMetricValue(price);
  const changeText = formatMetricValue(dailyChange, { signed: true });
  const differentCurrency =
    header.statementCurrency !== null &&
    listing !== null &&
    header.statementCurrency !== listing.tradingCurrency;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[28px] leading-tight font-semibold text-ink">{header.name}</h1>
            <CoverageTierBadge tier={header.coverageTier} />
            {mock ? <DemoBadge kind="MOCK" /> : null}
          </div>
          <p className="text-sm text-ink-muted" data-testid="stock-listing">
            {listing
              ? [
                  listing.symbol,
                  `${listing.exchangeName} (${listing.exchangeMic})`,
                  listing.tradingCurrency,
                  isin ? `ISIN ${isin}` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')
              : 'Nincs tőzsdei jegyzés'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {listing ? <RefreshButton listingId={listing.id} /> : null}
          <PlannedButton label="Figyelőlistára" />
          <PlannedButton label="Portfólióhoz" />
          <span id="planned-phase-11" className="sr-only">
            A Phase 11-ben készül el.
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-x-6 gap-y-2" data-testid="stock-price">
        <p className="text-3xl font-semibold text-ink tabular-nums">
          {priceText ?? <MissingValue reason={price.reasonHu ?? 'Nincs árfolyam'} />}
        </p>
        <p className="text-base">
          {changeText !== null && dailyChange.value !== null ? (
            <DeltaValue text={changeText} direction={direction(dailyChange.value)} />
          ) : (
            <span className="text-sm text-ink-muted">
              Napi változás:{' '}
              <ValueWithStatus
                value={null}
                status={dailyChange.status}
                reason={dailyChange.reasonHu ?? undefined}
              />
            </span>
          )}
        </p>
        {price.provenance ? (
          <p className="text-sm text-ink-muted">
            {header.quoteDelay ? DELAY_LABELS[header.quoteDelay] : 'Árfolyam'}
            {header.quoteTime ? ` · ${formatDate(header.quoteTime.slice(0, 10))}` : ''}
            {' · '}
            <ProvenanceBadge
              source={providerLabel(price.provenance.providerId)}
              asOf={formatDateTime(price.provenance.fetchedAt)}
              detail="Lekérés ideje"
            />
          </p>
        ) : null}
      </div>

      {differentCurrency ? (
        <p className="text-sm text-ink-muted" data-testid="currency-note">
          A kimutatások pénzneme {header.statementCurrency}, a kereskedésé{' '}
          {listing?.tradingCurrency}: az ár-alapú mutatók devizaátváltással számolnak (ECB-árfolyam,
          a mutatónál jelölve).
        </p>
      ) : null}

      {header.isStale && price.provenance ? (
        <StaleDataBanner lastFetchedAt={formatDateTime(price.provenance.fetchedAt)} />
      ) : null}
    </div>
  );
}
