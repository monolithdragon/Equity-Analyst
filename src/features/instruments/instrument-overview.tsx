import type { InstrumentOverview } from '@/application/use-cases/get-instrument-overview';
import { MissingValue } from '@/components/data-display/missing-value';
import { ProvenanceBadge } from '@/components/data-display/provenance-badge';
import { DemoBadge } from '@/components/feedback/demo-badge';
import { EmptyState } from '@/components/feedback/empty-state';
import { PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatCompact, formatDate, formatMoney } from '@/lib/format';
import { providerLabel, QUALITY_LABELS } from './provider-labels';
import { RefreshButton } from './refresh-button';

const TYPE_LABELS = { stock: 'Részvény', etf: 'ETF' } as const;
const DELAY_LABELS = {
  realtime: 'valós idejű',
  delayed: 'késleltetett',
  end_of_day: 'napvégi',
  periodic: 'időszakos',
} as const;

function compactMoney(value: string | null, currency: string) {
  return value === null ? <MissingValue /> : `${formatCompact(value)} ${currency}`;
}

/**
 * Az instrumentum összefoglaló nézete (Phase 06): jegyzések a legutóbbi árral és forrással, a tárolt idősor utolsó
 * napja, a legutóbbi éves kimutatások fő sorai. A teljes elemzőoldal (mutatók, grafikonok) a Phase 07-ben készül.
 */
export function InstrumentOverviewView({
  overview,
  mock = false,
  showHeader = true,
}: {
  overview: InstrumentOverview;
  mock?: boolean;
  /** `false`: a címsort és a „Frissítés” gombot egy külső fejléc adja (részvényoldal layoutja, T-07-02). */
  showHeader?: boolean;
}) {
  const { instrument, listings, annualStatements } = overview;
  const primary = listings.find((listing) => listing.isPrimary) ?? listings[0];
  const isin = instrument.identifiers.find((identifier) => identifier.idType === 'ISIN')?.value;

  return (
    <div className="space-y-6">
      {showHeader ? (
        <PageHeader
          title={instrument.name}
          description={[TYPE_LABELS[instrument.instrumentType], isin ? `ISIN ${isin}` : null]
            .filter(Boolean)
            .join(' · ')}
          badges={
            <>
              <Badge variant="secondary">{TYPE_LABELS[instrument.instrumentType]}</Badge>
              {mock ? <DemoBadge kind="MOCK" /> : null}
            </>
          }
          actions={primary ? <RefreshButton listingId={primary.id} /> : null}
        />
      ) : null}
      <p className="text-sm text-ink-muted">
        Összefoglaló nézet. A részletes elemzés (mutatók, grafikonok, DCF) a következő fázisokban
        készül.
      </p>

      <Card>
        <CardHeader>
          <CardTitle>Tőzsdei jegyzések</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tőzsde</TableHead>
                <TableHead>Ticker</TableHead>
                <TableHead>Pénznem</TableHead>
                <TableHead className="text-right">Legutóbbi ár</TableHead>
                <TableHead>Napi idősor vége</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {listings.map((listing) => (
                <TableRow key={listing.id} data-testid="listing-row">
                  <TableCell>
                    {listing.exchangeName}{' '}
                    <span className="text-xs text-ink-muted">({listing.exchangeMic})</span>
                    {listing.isPrimary ? (
                      <Badge className="ml-2" variant="outline">
                        elsődleges
                      </Badge>
                    ) : null}
                  </TableCell>
                  <TableCell className="font-mono">{listing.symbol}</TableCell>
                  <TableCell>{listing.tradingCurrency}</TableCell>
                  <TableCell className="text-right">
                    {listing.quote ? (
                      <div className="space-y-0.5">
                        <p className="font-medium tabular-nums">
                          {formatMoney(listing.quote.price, listing.quote.currency)}
                        </p>
                        <ProvenanceBadge
                          source={providerLabel(listing.quote.providerId)}
                          asOf={formatDate(listing.quote.quoteTime.slice(0, 10))}
                          detail={`${DELAY_LABELS[listing.quote.delay]} adat`}
                        />
                      </div>
                    ) : (
                      <MissingValue reason="Nincs ár – ingyenes forrásból nem elérhető" />
                    )}
                  </TableCell>
                  <TableCell>
                    {listing.latestDailyPriceDate ? (
                      formatDate(listing.latestDailyPriceDate)
                    ) : (
                      <MissingValue />
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {instrument.instrumentType === 'stock' ? (
        <Card>
          <CardHeader>
            <CardTitle>Éves kimutatások (fő sorok)</CardTitle>
          </CardHeader>
          <CardContent>
            {annualStatements && annualStatements.periods.length > 0 ? (
              <div className="space-y-2">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Pénzügyi év</TableHead>
                      <TableHead>Zárónap</TableHead>
                      <TableHead className="text-right">Árbevétel</TableHead>
                      <TableHead className="text-right">Nettó eredmény</TableHead>
                      <TableHead className="text-right">Mérlegfőösszeg</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {annualStatements.periods.map((period) => (
                      <TableRow key={period.endDate} data-testid="statement-row">
                        <TableCell>
                          {period.fiscalYear ?? '–'}
                          {period.isRestated ? (
                            <Badge className="ml-2" variant="outline">
                              módosítva
                            </Badge>
                          ) : null}
                        </TableCell>
                        <TableCell>{formatDate(period.endDate)}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {compactMoney(period.revenue, period.currency)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {compactMoney(period.netIncome, period.currency)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {compactMoney(period.totalAssets, period.currency)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <ProvenanceBadge
                  source={providerLabel(annualStatements.providerId)}
                  asOf={formatDate(annualStatements.fetchedAt.slice(0, 10))}
                  detail={QUALITY_LABELS[annualStatements.quality]}
                />
              </div>
            ) : (
              <EmptyState
                title="Nincs tárolt kimutatás"
                description="A piac fundamentumai ingyenes forrásból nem elérhetők, vagy a forrás még nem adott adatot. A „Frissítés” újrapróbálja. Tipp: ha tickerrel vetted fel, keresd meg az ISIN-jével a felső keresőben (pl. DE0007164600), és válaszd ki újra – így a kibocsátó azonosítója is feloldható, és a kimutatás letölthető."
              />
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
