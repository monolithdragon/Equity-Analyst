import type {
  InstrumentIdentifier,
  InstrumentRepository,
  ListingRepository,
  MarketDataRepository,
  StatementRepository,
} from '@/application/ports/repositories';
import type { DataDelay, DataQuality } from '@/domain/shared/data-point';
import { type Dec, toDecimalString } from '@/domain/shared/decimal';

/** Az instrumentum összefoglaló nézetének adatai (Phase 06; a teljes elemzőoldal a Phase 07-ben). */
export interface InstrumentOverview {
  readonly instrument: {
    readonly id: string;
    readonly name: string;
    readonly instrumentType: 'stock' | 'etf';
    readonly identifiers: readonly InstrumentIdentifier[];
  };
  readonly listings: readonly ListingOverview[];
  /** A legjobb minőségű forrás legutóbbi éves kimutatásai; ha nincs, `null`. */
  readonly annualStatements: StatementsOverview | null;
}

export interface ListingOverview {
  readonly id: string;
  readonly exchangeMic: string;
  readonly exchangeName: string;
  readonly symbol: string;
  readonly tradingCurrency: string;
  readonly isPrimary: boolean;
  readonly quote: {
    /** Pontos decimális szöveg (a megjelenítés formázza). */
    readonly price: string;
    readonly previousClose: string | null;
    readonly currency: string;
    readonly quoteTime: string;
    readonly delay: DataDelay;
    readonly providerId: string;
    readonly fetchedAt: string;
  } | null;
  readonly latestDailyPriceDate: string | null;
}

export interface StatementsOverview {
  readonly providerId: string;
  readonly quality: DataQuality;
  readonly fetchedAt: string;
  readonly periods: readonly {
    readonly fiscalYear: number | null;
    readonly endDate: string;
    readonly currency: string;
    readonly revenue: string | null;
    /** A tulajdonosokra jutó nettó eredmény, ennek hiányában a teljes nettó eredmény. */
    readonly netIncome: string | null;
    readonly totalAssets: string | null;
    readonly isRestated: boolean;
  }[];
}

const text = (value: Dec | null | undefined): string | null =>
  value == null ? null : toDecimalString(value);
const ANNUAL_PERIODS = 5;

export function makeGetInstrumentOverview(deps: {
  readonly instruments: InstrumentRepository;
  readonly listings: ListingRepository;
  readonly marketData: MarketDataRepository;
  readonly statements: StatementRepository;
}) {
  return {
    /** `null`, ha az instrumentum nem létezik. */
    async execute(instrumentId: string): Promise<InstrumentOverview | null> {
      const instrument = await deps.instruments.findById(instrumentId);
      if (!instrument) return null;

      const listings = await deps.listings.findByInstrument(instrumentId);
      const listingOverviews: ListingOverview[] = [];
      for (const listing of listings) {
        const quote = await deps.marketData.getQuote(listing.id);
        listingOverviews.push({
          id: listing.id,
          exchangeMic: listing.exchangeMic,
          exchangeName: listing.exchangeName,
          symbol: listing.symbol,
          tradingCurrency: listing.tradingCurrency,
          isPrimary: listing.isPrimary,
          quote: quote
            ? {
                price: toDecimalString(quote.quote.price),
                previousClose: text(quote.quote.previousClose),
                currency: quote.quote.currency,
                quoteTime: quote.quote.quoteTime,
                delay: quote.quote.delay,
                providerId: quote.provenance.providerId,
                fetchedAt: quote.provenance.fetchedAt,
              }
            : null,
          latestDailyPriceDate: await deps.marketData.getLatestPriceDate(listing.id, '1d'),
        });
      }

      // A repository minőség (A előbb), majd szolgáltató szerint rendez: az első a legjobb forrás.
      const best = (await deps.statements.get(instrumentId, 'FY', ANNUAL_PERIODS))[0];
      const annualStatements: StatementsOverview | null = best
        ? {
            providerId: best.providerId,
            quality: best.quality,
            fetchedAt: best.fetchedAt,
            periods: best.statements.periods.map((period) => ({
              fiscalYear: period.period.fiscalYear,
              endDate: period.period.endDate,
              currency: period.currency,
              revenue: text(period.incomeStatement.revenue),
              netIncome: text(
                period.incomeStatement.net_income_attributable_parent ??
                  period.incomeStatement.net_income,
              ),
              totalAssets: text(period.balanceSheet.total_assets),
              isRestated: period.isRestated,
            })),
          }
        : null;

      return {
        instrument: {
          id: instrument.id,
          name: instrument.name,
          instrumentType: instrument.instrumentType,
          identifiers: instrument.identifiers,
        },
        listings: listingOverviews,
        annualStatements,
      };
    },
  };
}

export type GetInstrumentOverview = ReturnType<typeof makeGetInstrumentOverview>;
