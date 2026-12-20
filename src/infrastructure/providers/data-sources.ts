import 'server-only';
import type { CompanyIdentifierProvider } from '@/application/ports/company-identifier-provider';
import type { CurrencyExchangeProvider } from '@/application/ports/currency-exchange-provider';
import type {
  DataSources,
  InstrumentContext,
  ListingContext,
} from '@/application/ports/data-sources';
import type {
  FinancialStatementsProvider,
  NormalizedStatements,
} from '@/application/ports/financial-statements-provider';
import type {
  InstrumentCandidate,
  InstrumentSearchProvider,
} from '@/application/ports/instrument-search-provider';
import type { ProviderListingRef } from '@/application/ports/provider-refs';
import type { ProviderResult } from '@/application/ports/provider-result';
import { isValidIsin } from '@/domain/shared/isin';
import type { ExchangeCodeMaps } from '@/infrastructure/db/repositories/exchange-code-repository';
import type { AlphaVantageProvider } from './alpha-vantage/adapter';
import type { FmpProvider } from './fmp/adapter';
import type { LeiResolver } from './gleif/lei-resolver';
import type { KnownProviderId, ProviderCapability } from './provider-catalog';
import { deriveProviderSymbols, isUsListing } from './provider-symbols';
import { type ChainDependencies, type ChainStep, type ChainSupplement, runChain } from './registry';
import type { TwelveDataProvider } from './twelve-data/adapter';

/** Egy beállítható adapter: `configured` = van kulcs / User-Agent. */
interface Configurable<P> {
  readonly provider: P;
  readonly configured: boolean;
}

export interface DataSourceAdapters {
  readonly sec: {
    readonly statements: FinancialStatementsProvider;
    readonly directory: CompanyIdentifierProvider;
    readonly configured: boolean;
  };
  readonly xbrlFilings: FinancialStatementsProvider;
  readonly openFigi: InstrumentSearchProvider;
  readonly leiResolver: LeiResolver;
  readonly frankfurter: {
    readonly ecb: CurrencyExchangeProvider;
    readonly mnb: CurrencyExchangeProvider;
  };
  readonly alphaVantage: Configurable<AlphaVantageProvider>;
  readonly fmp: Configurable<FmpProvider>;
  readonly twelveData: Configurable<TwelveDataProvider>;
}

export interface DataSourceDependencies extends ChainDependencies {
  readonly exchangeCodes: ExchangeCodeMaps;
}

/** Egy lánclépés „feladata”: a szolgáltató hívása a már összeállított paraméterekkel. */
type Task<T> = (signal?: AbortSignal) => Promise<ProviderResult<T>>;

/** A FMP egy kimutatás-lekérése időszaktípusonként 3 kérés (eredmény + mérleg + cash flow); az AV-é 3. */
const FMP_STATEMENT_COST_PER_TYPE = 3;
const AV_STATEMENT_COST = 3;
/** filings.xbrl.org: a lista + legfeljebb 4 jelentés. */
const XBRL_MAX_REPORTS = 4;
/** FMP-keresés: `search-symbol` + `search-name`. */
const FMP_SEARCH_COST = 2;

/** A keresés „kész”, ha van legalább egy hozzáadható (tőzsde + pénznem + típus) jelölt. */
const isAddable = (candidate: InstrumentCandidate) =>
  candidate.exchangeMic !== null &&
  candidate.tradingCurrency !== null &&
  candidate.instrumentType !== null;

const candidateKey = (candidate: InstrumentCandidate) =>
  `${candidate.exchangeMic ?? '-'}|${candidate.symbol.toUpperCase()}`;

/**
 * Keresési találatok összefésülése: azonos (MIC, ticker) jelöltnél a hiányzó mezőket (pénznem, típus, ISIN, FIGI)
 * a következő forrás pótolja; a meglévő értéket nem írja felül. Az új jegyzések a lista végére kerülnek.
 */
export function mergeCandidates(
  current: InstrumentCandidate[],
  next: InstrumentCandidate[],
): InstrumentCandidate[] {
  const byKey = new Map(next.map((candidate) => [candidateKey(candidate), candidate]));
  const merged = current.map((candidate) => {
    const other = byKey.get(candidateKey(candidate));
    if (!other) return candidate;
    return {
      ...candidate,
      tradingCurrency: candidate.tradingCurrency ?? other.tradingCurrency,
      instrumentType: candidate.instrumentType ?? other.instrumentType,
      isin: candidate.isin ?? other.isin,
      figi: candidate.figi ?? other.figi,
      shareClassFigi: candidate.shareClassFigi ?? other.shareClassFigi,
    };
  });
  const present = new Set(merged.map(candidateKey));
  return [...merged, ...next.filter((candidate) => !present.has(candidateKey(candidate)))];
}

/** A jelöltek leggyakoribb tickere (egy ISIN-hez tőzsdénként eltérő is lehet, pl. SAP / 1SAP / SAPEUR). */
export function mostCommonSymbol(candidates: readonly InstrumentCandidate[]): string | null {
  const counts = new Map<string, number>();
  for (const candidate of candidates)
    counts.set(candidate.symbol, (counts.get(candidate.symbol) ?? 0) + 1);
  return (
    [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null
  );
}

const searchSupplement: ChainSupplement<InstrumentCandidate[]> = {
  isComplete: (candidates) => candidates.some(isAddable),
  combine: mergeCandidates,
};

/**
 * A szolgáltatói láncok (ADR-0006) egy helyen. Minden hívás a `runChain`-en megy át: kihagyás (kulcs / piac),
 * kvótafoglalás, napló, fallback. A sorrend:
 * - keresés: ISIN → OpenFIGI → Twelve Data → FMP → AV; szöveg → Twelve Data → OpenFIGI → FMP → AV (mezőpótlással);
 * - árfolyam / napi idősor: USA → FMP → Twelve Data → AV; máshol → AV; heti / havi → AV;
 * - osztalék: USA → FMP → AV; máshol → AV;
 * - kimutatás: SEC (CIK) → filings.xbrl.org (LEI) → FMP (USA) → AV (USA);
 * - deviza: Frankfurter ECB → MNB.
 */
export function createDataSources(
  adapters: DataSourceAdapters,
  deps: DataSourceDependencies,
): DataSources {
  const { alphaVantage, fmp, twelveData } = adapters;

  async function chain<T>(
    capability: ProviderCapability,
    operation: string,
    steps: ChainStep<Task<T>>[],
    options: {
      subject?: { instrumentId?: string; listingId?: string };
      supplement?: ChainSupplement<T>;
      signal?: AbortSignal;
    } = {},
  ): Promise<ProviderResult<T>> {
    const result = await runChain(
      { capability, operation, steps, call: (task, signal) => task(signal), ...options },
      deps,
    );
    return result.ok
      ? { ok: true, data: result.data, provenance: result.provenance }
      : { ok: false, error: result.error };
  }

  function listingRef(
    listing: ListingContext,
    providerId: KnownProviderId,
  ): ProviderListingRef | null {
    const providerSymbol = listing.providerSymbols[providerId];
    if (!providerSymbol) return null;
    return {
      listingId: listing.listingId,
      providerId,
      providerSymbol,
      exchangeMic: listing.exchangeMic,
      tradingCurrency: listing.tradingCurrency,
    };
  }

  /** Jegyzésalapú lépés: csak akkor támogatott, ha van a szolgáltatónál szimbólum. */
  function listingStep<T>(
    providerId: KnownProviderId,
    configured: boolean,
    listing: ListingContext,
    run: (ref: ProviderListingRef) => Promise<ProviderResult<T>>,
    quotaCost = 1,
  ): ChainStep<Task<T>> {
    const ref = listingRef(listing, providerId);
    return {
      providerId,
      isConfigured: configured,
      supports: ref !== null,
      quotaCost,
      provider: () => (ref ? run(ref) : Promise.reject(new Error('unreachable: unsupported step'))),
    };
  }

  const subjectOf = (listing: ListingContext) => ({
    instrumentId: listing.instrumentId,
    listingId: listing.listingId,
  });

  return {
    async searchInstruments(query, signal) {
      const byIsin = isValidIsin(query.trim().toUpperCase());
      // ISIN-keresésnél a pénznemet pótló Twelve Data a tickerre keres (az ISIN-t nem ismeri): az OpenFIGI
      // találatainak leggyakoribb tickerével (pl. DE0007164600 → SAP). Szöveges keresésnél az eredeti kifejezéssel.
      let tickerFromFigi: string | null = null;
      const figi: ChainStep<Task<InstrumentCandidate[]>> = {
        providerId: 'openfigi',
        isConfigured: true,
        provider: async (s) => {
          const result = await adapters.openFigi.search(query, s);
          if (byIsin && result.ok) tickerFromFigi = mostCommonSymbol(result.data);
          return result;
        },
      };
      const td: ChainStep<Task<InstrumentCandidate[]>> = {
        providerId: 'twelve_data',
        isConfigured: twelveData.configured,
        provider: (s) => twelveData.provider.search(byIsin ? (tickerFromFigi ?? query) : query, s),
      };
      return chain(
        'search',
        'searchInstruments',
        [
          ...(byIsin ? [figi, td] : [td, figi]),
          {
            providerId: 'fmp',
            isConfigured: fmp.configured,
            quotaCost: FMP_SEARCH_COST,
            provider: (s) => fmp.provider.search(query, s),
          },
          {
            providerId: 'alpha_vantage',
            isConfigured: alphaVantage.configured,
            provider: (s) => alphaVantage.provider.search(query, s),
          },
        ],
        { supplement: searchSupplement, signal },
      );
    },

    async deriveProviderSymbols(exchangeMic, symbol) {
      return deriveProviderSymbols(exchangeMic, symbol, deps.exchangeCodes);
    },

    async findCompanyIdentity(ticker) {
      return chain('identify', 'findCompanyIdentity', [
        {
          providerId: 'sec_edgar',
          isConfigured: adapters.sec.configured,
          provider: () => adapters.sec.directory.findByTicker(ticker),
        },
      ]);
    },

    async findCompanyByLegalName(legalName) {
      return chain('identify', 'findCompanyByLegalName', [
        {
          providerId: 'sec_edgar',
          isConfigured: adapters.sec.configured,
          provider: () => adapters.sec.directory.findByLegalName(legalName),
        },
      ]);
    },

    async findLei(lookup) {
      return chain('identify', 'findLei', [
        {
          providerId: 'gleif',
          isConfigured: true,
          provider: () => adapters.leiResolver.findLei(lookup),
        },
      ]);
    },

    async latestQuote(listing) {
      const us = isUsListing(listing.exchangeMic);
      const steps = [
        ...(us
          ? [
              listingStep('fmp', fmp.configured, listing, (ref) =>
                fmp.provider.getLatestQuote(ref),
              ),
              listingStep('twelve_data', twelveData.configured, listing, (ref) =>
                twelveData.provider.getLatestQuote(ref),
              ),
            ]
          : []),
        listingStep('alpha_vantage', alphaVantage.configured, listing, (ref) =>
          alphaVantage.provider.getLatestQuote(ref),
        ),
      ];
      return chain('quote', 'latestQuote', steps, { subject: subjectOf(listing) });
    },

    async priceHistory(listing, range) {
      const dailyUs = range.interval === '1d' && isUsListing(listing.exchangeMic);
      const steps = [
        ...(dailyUs
          ? [
              listingStep('fmp', fmp.configured, listing, (ref) =>
                fmp.provider.getHistoricalPrices(ref, range),
              ),
              listingStep('twelve_data', twelveData.configured, listing, (ref) =>
                twelveData.provider.getHistoricalPrices(ref, range),
              ),
            ]
          : []),
        listingStep('alpha_vantage', alphaVantage.configured, listing, (ref) =>
          alphaVantage.provider.getHistoricalPrices(ref, range),
        ),
      ];
      return chain('price_history', `priceHistory:${range.interval}`, steps, {
        subject: subjectOf(listing),
      });
    },

    async dividends(listing) {
      const steps = [
        ...(isUsListing(listing.exchangeMic)
          ? [listingStep('fmp', fmp.configured, listing, (ref) => fmp.provider.getDividends(ref))]
          : []),
        listingStep('alpha_vantage', alphaVantage.configured, listing, (ref) =>
          alphaVantage.provider.getDividends(ref),
        ),
      ];
      return chain('dividends', 'dividends', steps, { subject: subjectOf(listing) });
    },

    // ADR-0019: egyelőre csak az Alpha Vantage SPLITS (az FMP ingyenes elérése nem ellenőrzött).
    async splits(listing) {
      const steps = [
        listingStep('alpha_vantage', alphaVantage.configured, listing, (ref) =>
          alphaVantage.provider.getSplits(ref),
        ),
      ];
      return chain('splits', 'splits', steps, { subject: subjectOf(listing) });
    },

    async statements(instrument: InstrumentContext, request) {
      const identifier = (type: 'CIK' | 'LEI') =>
        instrument.identifiers.find((entry) => entry.idType === type)?.value;
      const cik = identifier('CIK');
      const lei = identifier('LEI');
      const us = isUsListing(instrument.listing.exchangeMic);
      const symbolStep = (
        providerId: 'fmp' | 'alpha_vantage',
        provider: FinancialStatementsProvider,
        configured: boolean,
        cost: number,
      ): ChainStep<Task<NormalizedStatements>> => {
        const symbol = instrument.listing.providerSymbols[providerId];
        return {
          providerId,
          isConfigured: configured,
          supports: us && symbol !== undefined,
          quotaCost: cost,
          provider: () =>
            provider.getStatements(
              {
                instrumentId: instrument.instrumentId,
                providerId,
                identifierType: 'SYMBOL',
                identifier: symbol ?? '',
              },
              request,
            ),
        };
      };
      const fmpTypes = request.periodTypes.filter((type) => type === 'FY' || type === 'Q').length;
      return chain(
        'statements',
        'statements',
        [
          {
            providerId: 'sec_edgar',
            isConfigured: adapters.sec.configured,
            supports: cik !== undefined,
            provider: () =>
              adapters.sec.statements.getStatements(
                {
                  instrumentId: instrument.instrumentId,
                  providerId: 'sec_edgar',
                  identifierType: 'CIK',
                  identifier: cik ?? '',
                },
                request,
              ),
          },
          {
            providerId: 'xbrl_filings',
            isConfigured: true,
            supports: lei !== undefined,
            quotaCost: 1 + Math.min(XBRL_MAX_REPORTS, Math.max(1, Math.ceil(request.limit / 2))),
            provider: () =>
              adapters.xbrlFilings.getStatements(
                {
                  instrumentId: instrument.instrumentId,
                  providerId: 'xbrl_filings',
                  identifierType: 'LEI',
                  identifier: lei ?? '',
                },
                request,
              ),
          },
          symbolStep(
            'fmp',
            fmp.provider,
            fmp.configured,
            FMP_STATEMENT_COST_PER_TYPE * Math.max(1, fmpTypes),
          ),
          symbolStep(
            'alpha_vantage',
            alphaVantage.provider,
            alphaVantage.configured,
            AV_STATEMENT_COST,
          ),
        ],
        {
          subject: {
            instrumentId: instrument.instrumentId,
            listingId: instrument.listing.listingId,
          },
        },
      );
    },

    async fxRates(base, quotes, date) {
      return chain('fx', 'fxRates', [
        {
          providerId: 'frankfurter',
          isConfigured: true,
          provider: () => adapters.frankfurter.ecb.getRates(base, quotes, date),
        },
        {
          providerId: 'frankfurter',
          isConfigured: true,
          provider: () => adapters.frankfurter.mnb.getRates(base, quotes, date),
        },
      ]);
    },
  };
}
