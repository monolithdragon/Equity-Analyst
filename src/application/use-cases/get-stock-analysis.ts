import type {
  GrowthView,
  MetricTableView,
  PriceHistoryView,
  MetricView,
  StockHeaderView,
  StockOverviewView,
  TablePeriodType,
  ValuationView,
} from '@/application/dto/stock-analysis-view-model';
import type { Clock } from '@/application/ports/clock';
import type {
  InstrumentRepository,
  ListingRepository,
  MarketDataRepository,
  SplitRepository,
  StatementRepository,
  StoredInstrument,
  StoredListing,
} from '@/application/ports/repositories';
import { priceRange } from '@/domain/financials/price-range';
import { toMainUnit } from '@/domain/fx/fx-conversion';
import { operatingLeverageSeries } from '@/domain/formulas/stock/growth';
import { periodReturn } from '@/domain/formulas/general/returns';
import type { CalcResult } from '@/domain/shared/calc-result';
import { type Dec, toDecimalString } from '@/domain/shared/decimal';
import { money } from '@/domain/shared/money';
import type { PeriodType } from '@/domain/shared/period';
import type { GetFxRate } from './get-fx-rate';
import { type CurrentMetrics, buildCurrentMetrics } from './stock-analysis/current-metrics';
import { createFxConverter } from './stock-analysis/fx-converter';
import { buildPriceHistory } from './stock-analysis/price-history';
import { adjustForSplits } from './stock-analysis/split-adjust';
import { metricFromCalc, reportedMetric, unavailableMetric } from './stock-analysis/metric-view';
import {
  chronologicalPeriods,
  type PeriodData,
  trailingTwelveMonthsData,
} from './stock-analysis/statement-data';
import {
  BALANCE_SHEET_ROWS,
  buildRows,
  CASH_FLOW_ROWS,
  FINANCIALS_ROWS,
  GROWTH_ROWS,
  MARGIN_ROWS,
  operatingIncomeOf,
  OPERATING_LEVERAGE_ROW,
  RETURN_ROWS,
} from './stock-analysis/tables';

/** Tárolt időszakok száma időszaktípusonként (a frissítés is legfeljebb ennyit kér le, T-06-12). */
const PERIOD_LIMIT = 10;
/** Az árfolyam-lekérés ennyi nap után számít elavultnak (hétvége + ünnepnap még nem). */
const STALE_AFTER_DAYS = 4;
const DAY_MS = 86_400_000;

export type StockHeaderResult =
  | { readonly status: 'ok'; readonly header: StockHeaderView }
  | { readonly status: 'not_found' }
  | { readonly status: 'wrong_type'; readonly instrumentType: 'etf' };

export interface CashFlowView {
  readonly table: MetricTableView;
  /** A jelenlegi FCF-hozam (S-29) – az Értékeltség fül azonos mutatója. */
  readonly fcfYield: MetricView;
}

interface Deps {
  readonly instruments: InstrumentRepository;
  readonly listings: ListingRepository;
  readonly marketData: MarketDataRepository;
  readonly statements: StatementRepository;
  readonly splits: SplitRepository;
  readonly getFxRate: GetFxRate;
  readonly clock: Clock;
}

function primaryListing(listings: readonly StoredListing[]): StoredListing | null {
  return listings.find((listing) => listing.isPrimary) ?? listings[0] ?? null;
}

const isoDay = (date: Date) => date.toISOString().slice(0, 10);
/** Magyar dátumforma a felirat-szövegekhez (`2026-12-18` → `2026. 12. 18.`). */
const huDate = (iso: string) => `${iso.slice(0, 4)}. ${iso.slice(5, 7)}. ${iso.slice(8, 10)}.`;
const daysAgo = (date: Date, days: number) => isoDay(new Date(date.getTime() - days * DAY_MS));

/** Összevethető előző időszak: az előző pénzügyi év azonos időszaka (FY ↔ FY, Q3 ↔ előző évi Q3). */
function previousOf(periods: readonly PeriodData[]) {
  return (period: PeriodData): PeriodData | null => {
    const year = period.column.fiscalYear;
    if (year === null) return null;
    return (
      periods.find(
        (candidate) =>
          candidate.column.fiscalYear === year - 1 &&
          candidate.column.fiscalPeriod === period.column.fiscalPeriod,
      ) ?? null
    );
  };
}

function emptyTable(periodType: TablePeriodType, reasonHu: string): MetricTableView {
  return { periodType, columns: [], rows: [], provenance: null, emptyReasonHu: reasonHu };
}

const NO_PERIODS_HU: Readonly<Record<TablePeriodType, string>> = {
  FY: 'A forrás nem közöl éves kimutatást ehhez a részvényhez.',
  Q: 'A forrás nem közöl negyedéves adatot – az éves nézet elérhető.',
  TTM: 'A forrás nem közöl negyedéves adatot, ezért TTM sem számolható.',
};

/**
 * A részvényelemző oldal use case-e (Phase 07, T-07-01): a tárolt adatokból a domain-képletekkel számolt,
 * megjelenítésre kész view model. Minden fül csak a saját szakaszát kéri le (lásd a Phase 07 dokumentum 18. fejezetét).
 * Hívás csak olvas; egyedül a devizaárfolyam hiányakor kér le árfolyamot (`GetFxRate`, ingyenes ECB-forrás).
 */
export function makeGetStockAnalysis(deps: Deps) {
  async function stockInstrument(instrumentId: string): Promise<StoredInstrument | null> {
    const instrument = await deps.instruments.findById(instrumentId);
    return instrument?.instrumentType === 'stock' ? instrument : null;
  }

  /**
   * A tárolt időszakok, a részvényfelosztásokra igazítva (X-16, T-07-14): minden további számítás (táblázat,
   * növekedés, TTM, P/E) már az összevethető EPS-ből és részvényszámból dolgozik.
   */
  async function periods(instrumentId: string, periodType: PeriodType) {
    const [stored, splits] = await Promise.all([
      deps.statements.get(instrumentId, periodType, PERIOD_LIMIT),
      deps.splits.get(instrumentId),
    ]);
    return adjustForSplits(stored, splits, isoDay(deps.clock.now()));
  }

  async function table(
    instrumentId: string,
    periodType: TablePeriodType,
    rows: Parameters<typeof buildRows>[0],
  ): Promise<MetricTableView> {
    if (periodType === 'TTM') {
      const ttm = trailingTwelveMonthsData((await periods(instrumentId, 'Q')).stored);
      if (ttm.data === null) return emptyTable('TTM', ttm.unavailableReasonHu ?? NO_PERIODS_HU.TTM);
      return {
        periodType,
        columns: [ttm.data.column],
        rows: buildRows(rows, [ttm.data], () => null),
        provenance: ttm.data.provenance(null, null),
        emptyReasonHu: null,
      };
    }
    const loaded = await periods(instrumentId, periodType);
    const data = chronologicalPeriods(loaded.stored, loaded.adjustments);
    if (data.length === 0) return emptyTable(periodType, NO_PERIODS_HU[periodType]);
    return {
      periodType,
      columns: data.map((period) => period.column),
      rows: buildRows(rows, data, previousOf(data)),
      provenance: (data.at(-1) as PeriodData).provenance(null, null),
      emptyReasonHu: null,
    };
  }

  /** Az ár-alapú mutatók közös kiszámítása (Áttekintés, Értékeltség, Cash flow FCF-hozam). */
  async function currentMetrics(instrument: StoredInstrument): Promise<CurrentMetrics> {
    const listing = primaryListing(await deps.listings.findByInstrument(instrument.id));
    const [quote, dividends, dividendsFetchedAt, annual, quarterly] = await Promise.all([
      listing ? deps.marketData.getQuote(listing.id) : null,
      listing ? deps.marketData.getDividends(listing.id) : [],
      listing ? deps.marketData.getDividendsFetchedAt(listing.id) : null,
      periods(instrument.id, 'FY'),
      periods(instrument.id, 'Q'),
    ]);
    const targetCurrency = quote
      ? toMainUnit(money(quote.quote.price, quote.quote.currency)).currency
      : listing
        ? toMainUnit(money('0', listing.tradingCurrency)).currency
        : null;
    return buildCurrentMetrics({
      quote,
      annual: chronologicalPeriods(annual.stored, annual.adjustments),
      quarterly: chronologicalPeriods(quarterly.stored, quarterly.adjustments),
      ttm: trailingTwelveMonthsData(quarterly.stored).data,
      dividends,
      dividendsFetchedAt,
      fx: targetCurrency ? createFxConverter(deps.getFxRate, targetCurrency) : null,
      today: isoDay(deps.clock.now()),
    });
  }

  /** Fejléc (T-07-02): név, jegyzés, ár, napi változás, lefedettségi szint, frissesség. */
  async function header(instrumentId: string): Promise<StockHeaderResult> {
    const instrument = await deps.instruments.findById(instrumentId);
    if (!instrument) return { status: 'not_found' };
    if (instrument.instrumentType !== 'stock')
      return { status: 'wrong_type', instrumentType: 'etf' };
    const listing = primaryListing(await deps.listings.findByInstrument(instrumentId));
    const [quote, annual, quarterly, statementsFetchedAt] = await Promise.all([
      listing ? deps.marketData.getQuote(listing.id) : null,
      deps.statements.get(instrumentId, 'FY', 1),
      deps.statements.get(instrumentId, 'Q', 1),
      deps.statements.getLatestFetchedAt(instrumentId),
    ]);
    const provenance = quote
      ? {
          providerId: quote.provenance.providerId,
          sourceRef: quote.provenance.sourceRef ?? null,
          fetchedAt: quote.provenance.fetchedAt,
          asOf: quote.quote.quoteTime,
          quality: quote.provenance.quality,
          delay: quote.quote.delay,
          lineSource: null,
        }
      : null;
    const price = quote ? money(quote.quote.price, quote.quote.currency) : null;
    const previousClose =
      quote?.quote.previousClose != null
        ? money(quote.quote.previousClose, quote.quote.currency)
        : null;
    const change = periodReturn(previousClose?.amount ?? null, price?.amount ?? null);
    const dailyChange: CalcResult<Dec> = change.ok
      ? { ...change, value: change.value.cumulative }
      : change;
    const meta = (id: string, labelHu: string) => ({
      id,
      labelHu,
      provenance,
      currency: quote?.quote.currency ?? listing?.tradingCurrency ?? null,
    });
    const hasStatements = annual.length > 0 || quarterly.length > 0;
    const coverageTier =
      annual[0]?.quality === 'A' && quarterly.length > 0 ? 1 : hasStatements ? 2 : quote ? 3 : null;
    const fetched = [quote?.provenance.fetchedAt, statementsFetchedAt].filter(
      (value): value is string => typeof value === 'string',
    );
    const now = deps.clock.now().getTime();
    return {
      status: 'ok',
      header: {
        instrumentId: instrument.id,
        name: instrument.name,
        countryCode: instrument.countryCode,
        identifiers: instrument.identifiers,
        listing: listing
          ? {
              id: listing.id,
              symbol: listing.symbol,
              exchangeMic: listing.exchangeMic,
              exchangeName: listing.exchangeName,
              tradingCurrency: listing.tradingCurrency,
            }
          : null,
        price: reportedMetric(price, 'money_per_share', meta('price', 'Árfolyam')),
        previousClose: reportedMetric(
          previousClose,
          'money_per_share',
          meta('previous_close', 'Előző záróár'),
        ),
        dailyChange: metricFromCalc(dailyChange, meta('daily_change', 'Napi változás')),
        quoteTime: quote?.quote.quoteTime ?? null,
        quoteDelay: quote?.quote.delay ?? null,
        coverageTier,
        lastFetchedAt: fetched.sort().at(-1) ?? null,
        isStale: quote
          ? now - Date.parse(quote.provenance.fetchedAt) > STALE_AFTER_DAYS * DAY_MS
          : false,
        statementCurrency:
          annual[0]?.statements.periods[0]?.currency ??
          quarterly[0]?.statements.periods[0]?.currency ??
          null,
      },
    };
  }

  return {
    header,

    /** Áttekintés (FR-STK-01): alapadatok kártyákon. */
    async overview(instrumentId: string): Promise<StockOverviewView | null> {
      const instrument = await stockInstrument(instrumentId);
      if (!instrument) return null;
      const current = await currentMetrics(instrument);
      const listing = primaryListing(await deps.listings.findByInstrument(instrumentId));
      const quote = listing ? await deps.marketData.getQuote(listing.id) : null;
      const today = deps.clock.now();
      const from = daysAgo(today, 365);
      const bars = listing
        ? await deps.marketData.getPriceBars(listing.id, {
            from,
            to: isoDay(today),
            interval: '1d',
          })
        : [];
      const range = priceRange(
        bars.map((bar) => ({ date: bar.date, high: bar.high, low: bar.low, close: bar.close })),
        from,
        isoDay(today),
      );
      const barCurrency = bars[0]?.currency ?? quote?.quote.currency ?? null;
      const rangeMeta = (id: string, labelHu: string, date: string | undefined) => ({
        id,
        labelHu,
        basisHu: range
          ? `52 hét (${huDate(range.firstDate)} – ${huDate(range.lastDate)})${date ? ` · ${huDate(date)}` : ''}`
          : '52 hét',
        provenance: bars[0]
          ? {
              providerId: bars[0].providerId,
              sourceRef: null,
              fetchedAt: quote?.provenance.fetchedAt ?? '',
              asOf: range?.lastDate ?? null,
              quality: 'B' as const,
              delay: 'end_of_day' as const,
              lineSource: null,
            }
          : null,
        currency: barCurrency,
      });
      const headerResult = await header(instrumentId);
      const headerView = headerResult.status === 'ok' ? headerResult.header : null;
      const missingSource = (
        id: string,
        labelHu: string,
        unit: MetricView['unit'],
        reasonHu: string,
      ) => unavailableMetric(unit, { id, labelHu, reasonHu });
      return {
        facts: [
          ...(headerView ? [headerView.price, headerView.previousClose] : []),
          current.byId.market_cap,
          current.byId.enterprise_value,
          range && barCurrency
            ? reportedMetric(
                money(range.high, barCurrency),
                'money_per_share',
                rangeMeta('high_52w', '52 hetes csúcs', range.highDate),
              )
            : missingSource(
                'high_52w',
                '52 hetes csúcs',
                'money_per_share',
                'Nincs tárolt napi árfolyam-idősor.',
              ),
          range && barCurrency
            ? reportedMetric(
                money(range.low, barCurrency),
                'money_per_share',
                rangeMeta('low_52w', '52 hetes mélypont', range.lowDate),
              )
            : missingSource(
                'low_52w',
                '52 hetes mélypont',
                'money_per_share',
                'Nincs tárolt napi árfolyam-idősor.',
              ),
          current.byId.shares_outstanding,
          missingSource(
            'float_shares',
            'Közkézhányad (float)',
            'shares',
            'Nincs forrásunk a közkézhányadhoz.',
          ),
          current.byId.eps,
          missingSource('beta', 'Béta', 'number', 'Nincs forrásunk a bétához.'),
          current.byId.dividend_per_share,
          current.byId.dividend_yield,
        ],
        hasStatements: current.hasStatements,
        profile: { sector: null, industry: null, countryCode: instrument.countryCode },
      };
    },

    /**
     * Árfolyamgrafikon (T-07-11, FR-STK-09): az elsődleges jegyzés napi idősora (legfeljebb a tárolt 5 év) és – a napi
     * kezdete előtt – a heti idősor (25 év, nem USA-jegyzésnél); időszakonként az elérhetőség és a hozam (X-11).
     */
    async priceHistory(instrumentId: string): Promise<PriceHistoryView | null> {
      const instrument = await stockInstrument(instrumentId);
      if (!instrument) return null;
      const listing = primaryListing(await deps.listings.findByInstrument(instrumentId));
      if (!listing) return buildPriceHistory([], [], null);
      const [splits, splitsFetchedAt] = await Promise.all([
        deps.splits.get(instrumentId),
        deps.splits.getFetchedAt(instrumentId),
      ]);
      const to = isoDay(deps.clock.now());
      const [daily, weekly, quote] = await Promise.all([
        deps.marketData.getPriceBars(listing.id, {
          from: daysAgo(deps.clock.now(), 11 * 366),
          to,
          interval: '1d',
        }),
        deps.marketData.getPriceBars(listing.id, { from: '1900-01-01', to, interval: '1wk' }),
        deps.marketData.getQuote(listing.id),
      ]);
      // Az idősor sorai nem hordozzák a lekérés idejét: a legutóbbi frissítésé (ugyanaz a frissítés kéri le) a legjobb közelítés.
      const providerId = daily.at(-1)?.providerId ?? weekly.at(-1)?.providerId ?? null;
      const lastDate = daily.at(-1)?.date ?? weekly.at(-1)?.date ?? null;
      return buildPriceHistory(
        daily,
        weekly,
        providerId === null
          ? null
          : {
              providerId,
              sourceRef: null,
              fetchedAt: quote?.provenance.fetchedAt ?? `${lastDate}T00:00:00.000Z`,
              asOf: lastDate,
              quality: 'B',
              delay: 'end_of_day',
              lineSource: null,
            },
        splits,
        splitsFetchedAt !== null,
      );
    },

    /** Pénzügyi kimutatások (FR-STK-02): éves / negyedéves / TTM. */
    async financials(
      instrumentId: string,
      periodType: TablePeriodType,
    ): Promise<MetricTableView | null> {
      if (!(await stockInstrument(instrumentId))) return null;
      return table(instrumentId, periodType, FINANCIALS_ROWS);
    },

    /** Növekedés (FR-STK-03): az előző összevethető időszakhoz képest; DOL csak éves nézetben. */
    async growth(instrumentId: string, periodType: 'FY' | 'Q'): Promise<GrowthView | null> {
      if (!(await stockInstrument(instrumentId))) return null;
      const loaded = await periods(instrumentId, periodType);
      const data = chronologicalPeriods(loaded.stored, loaded.adjustments);
      const previous = previousOf(data);
      const shown = data.filter((period) => previous(period) !== null);
      if (shown.length === 0) {
        return {
          table: emptyTable(
            periodType,
            data.length === 0
              ? NO_PERIODS_HU[periodType]
              : 'A növekedéshez legalább két összevethető időszak kell.',
          ),
          operatingLeverageSummary: null,
        };
      }
      const rows = periodType === 'FY' ? [...GROWTH_ROWS, OPERATING_LEVERAGE_ROW] : GROWTH_ROWS;
      const series =
        periodType === 'FY'
          ? operatingLeverageSeries(
              data.map((period) => {
                const operating = operatingIncomeOf(period);
                return {
                  revenue: period.money('incomeStatement', 'revenue'),
                  operatingIncome: operating.ok ? operating.value : null,
                };
              }),
            )
          : null;
      const summary = series?.ok ? series.value.summary : null;
      return {
        table: {
          periodType,
          columns: shown.map((period) => period.column),
          rows: buildRows(rows, shown, previous),
          provenance: (shown.at(-1) as PeriodData).provenance(null, null),
          emptyReasonHu: null,
        },
        operatingLeverageSummary:
          summary && series?.ok
            ? {
                median: toDecimalString(summary.median),
                min: toDecimalString(summary.min),
                max: toDecimalString(summary.max),
                validPairCount: series.value.validPairCount,
              }
            : null,
      };
    },

    /** Profitabilitás (FR-STK-04): árrések; ROIC / ROE / ROA csak éves nézetben. */
    async profitability(
      instrumentId: string,
      periodType: 'FY' | 'Q',
    ): Promise<MetricTableView | null> {
      if (!(await stockInstrument(instrumentId))) return null;
      return table(
        instrumentId,
        periodType,
        periodType === 'FY' ? [...RETURN_ROWS, ...MARGIN_ROWS] : MARGIN_ROWS,
      );
    },

    /** Mérleg (FR-STK-05). */
    async balanceSheet(
      instrumentId: string,
      periodType: 'FY' | 'Q',
    ): Promise<MetricTableView | null> {
      if (!(await stockInstrument(instrumentId))) return null;
      return table(instrumentId, periodType, BALANCE_SHEET_ROWS);
    },

    /** Cash flow (FR-STK-06) + a jelenlegi FCF-hozam. */
    async cashFlow(
      instrumentId: string,
      periodType: TablePeriodType,
    ): Promise<CashFlowView | null> {
      const instrument = await stockInstrument(instrumentId);
      if (!instrument) return null;
      const [cashFlowTable, current] = await Promise.all([
        table(instrumentId, periodType, CASH_FLOW_ROWS),
        currentMetrics(instrument),
      ]);
      return { table: cashFlowTable, fcfYield: current.byId.fcf_yield };
    },

    /** Értékeltség (FR-STK-07, FR-STK-11): a jelenlegi ár-alapú mutatók. */
    async valuation(instrumentId: string): Promise<ValuationView | null> {
      const instrument = await stockInstrument(instrumentId);
      if (!instrument) return null;
      const current = await currentMetrics(instrument);
      const ids = [
        'market_cap',
        'enterprise_value',
        'pe',
        'forward_pe',
        'price_to_fcf',
        'price_to_sales',
        'price_to_book',
        'ev_to_ebitda',
        'dividend_yield',
        'peg',
        'fcf_yield',
      ] as const;
      return {
        metrics: ids.map((id) => current.byId[id]),
        earningsBasisHu: current.earningsBasisHu,
      };
    },
  };
}

export type GetStockAnalysis = ReturnType<typeof makeGetStockAnalysis>;
