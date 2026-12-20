import type {
  PriceHistoryView,
  StockOverviewView,
} from '@/application/dto/stock-analysis-view-model';
import { MissingValue } from '@/components/data-display/missing-value';
import { EmptyState } from '@/components/feedback/empty-state';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MetricGrid } from './metric-grid';
import { PriceChart } from './price-chart';

const NO_PROFILE_SOURCE = 'Nincs forrásunk ehhez az adathoz.';

function ProfileValue({ value, reason }: { value: string | null; reason: string }) {
  return value === null ? <MissingValue reason={reason} /> : <>{value}</>;
}

/** Áttekintés fül (T-07-03, FR-STK-01): alapadatok kártyarácsban és a cégprofil. */
export function StockOverview({
  overview,
  priceHistory = null,
}: {
  overview: StockOverviewView;
  /** Az árfolyamgrafikon adatai (T-07-11); `null`: nem jelenik meg. */
  priceHistory?: PriceHistoryView | null;
}) {
  const { profile } = overview;
  return (
    <div className="space-y-6">
      {priceHistory ? <PriceChart history={priceHistory} /> : null}
      <section aria-labelledby="overview-facts" className="space-y-3">
        <h2 id="overview-facts" className="text-xl font-semibold text-ink">
          Alapadatok
        </h2>
        {!overview.hasStatements ? (
          <EmptyState
            title="Nincs tárolt kimutatás"
            description="A piac fundamentumai ingyenes forrásból nem elérhetők, vagy a forrás még nem adott adatot – a kimutatásra épülő mutatók ezért hiányoznak. A „Frissítés” újrapróbálja. Tipp: ha tickerrel vetted fel, keresd meg az ISIN-jével a felső keresőben (pl. DE0007164600), és válaszd ki újra – így a kibocsátó azonosítója is feloldható, és a kimutatás letölthető."
          />
        ) : null}
        <MetricGrid metrics={overview.facts} label="Alapadatok" />
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Cégprofil</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
            <dt className="text-ink-muted">Szektor</dt>
            <dd>
              <ProfileValue value={profile.sector} reason={NO_PROFILE_SOURCE} />
            </dd>
            <dt className="text-ink-muted">Iparág</dt>
            <dd>
              <ProfileValue value={profile.industry} reason={NO_PROFILE_SOURCE} />
            </dd>
            <dt className="text-ink-muted">Ország</dt>
            <dd>
              <ProfileValue value={profile.countryCode} reason="A forrás nem közölte." />
            </dd>
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
