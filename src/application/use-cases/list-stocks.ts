import type { StockListItemView, StockListView } from '@/application/dto/stock-analysis-view-model';
import type {
  InstrumentViewRepository,
  ListingRepository,
  MarketDataRepository,
} from '@/application/ports/repositories';
import { quoteMetrics } from './stock-analysis/quote-metrics';

/** A lista felső korlátja (személyes használat: néhány tucat instrumentum). */
export const STOCK_LIST_LIMIT = 200;
export const RECENT_LIMIT = 8;

/**
 * Részvénylista (T-07-12): az elemzett (tárolt) részvények elsődleges jegyzéssel, árral és napi változással, valamint
 * a felhasználó legutóbb megnyitottjai. A megnyitási előzmény felhasználói adat → a repository kérésenként, a
 * felhasználó munkamenetével jön (RLS), ezért hívási paraméter.
 */
export function makeListStocks(deps: {
  readonly listings: ListingRepository;
  readonly marketData: MarketDataRepository;
}) {
  return {
    async execute(input: {
      readonly userId: string;
      readonly views: InstrumentViewRepository;
    }): Promise<StockListView> {
      const [listings, recentViews] = await Promise.all([
        deps.listings.listPrimary('stock', STOCK_LIST_LIMIT),
        input.views.listRecent(input.userId, RECENT_LIMIT * 2),
      ]);
      const stocks: StockListItemView[] = await Promise.all(
        listings.map(async (listing) => {
          const quote = await deps.marketData.getQuote(listing.id);
          const metrics = quoteMetrics(quote, listing.tradingCurrency);
          return {
            instrumentId: listing.instrumentId,
            name: listing.instrumentName,
            symbol: listing.symbol,
            exchangeMic: listing.exchangeMic,
            exchangeName: listing.exchangeName,
            tradingCurrency: listing.tradingCurrency,
            price: metrics.price,
            dailyChange: metrics.dailyChange,
            quoteTime: quote?.quote.quoteTime ?? null,
          };
        }),
      );
      // A megnyitott ETF-ek és a már nem létező instrumentumok kimaradnak (a lista csak részvényeket mutat).
      const byInstrument = new Map(stocks.map((item) => [item.instrumentId, item]));
      const recent = recentViews
        .flatMap((view) => {
          const item = byInstrument.get(view.instrumentId);
          return item ? [{ ...item, lastViewedAt: view.lastViewedAt }] : [];
        })
        .slice(0, RECENT_LIMIT);
      return { stocks, recent };
    },
  };
}

export type ListStocks = ReturnType<typeof makeListStocks>;
