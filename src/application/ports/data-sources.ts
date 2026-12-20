import type { CurrencyCode } from '@/domain/shared/currency';
import type { IsoDate } from '@/domain/shared/period';
import type { CompanyIdentity } from './company-identifier-provider';
import type { FxRate } from './currency-exchange-provider';
import type { NormalizedStatements, StatementRequest } from './financial-statements-provider';
import type { InstrumentCandidate } from './instrument-search-provider';
import type {
  DividendEvent,
  PriceBar,
  PriceRange,
  Quote,
  SplitEvent,
} from './market-data-provider';
import type { ProviderResult } from './provider-result';
import type { InstrumentIdentifier } from './repositories';

/** Egy tárolt jegyzés, ahogy a szolgáltatói láncok kérik (a szolgáltatónkénti szimbólumokkal). */
export interface ListingContext {
  readonly listingId: string;
  readonly instrumentId: string;
  readonly instrumentType: 'stock' | 'etf';
  readonly exchangeMic: string;
  readonly symbol: string;
  readonly tradingCurrency: CurrencyCode;
  /** Szolgáltató → saját szimbólum (pl. `alpha_vantage` → `SAP.DEX`). Ahol nincs, ott az a szolgáltató kimarad. */
  readonly providerSymbols: Readonly<Record<string, string>>;
}

export interface InstrumentContext {
  readonly instrumentId: string;
  readonly identifiers: readonly InstrumentIdentifier[];
  /** Az elsődleges jegyzés (az FMP / Alpha Vantage kimutatásai a jegyzés szimbólumával kérhetők). */
  readonly listing: ListingContext;
}

/** A feloldott LEI és a kibocsátó hivatalos neve (a GLEIF-ből vagy a filings.xbrl.org-ból; `null`, ha nem jött). */
export interface IssuerLei {
  readonly lei: string;
  readonly legalName: string | null;
}

/**
 * A szolgáltatói fallback-láncok képességenként (ADR-0005, ADR-0006). A megvalósítás az infrastruktúrában
 * (`src/infrastructure/providers/data-sources.ts`) dönti el a sorrendet, a kvótát és a naplózást; az
 * application csak az eredményt kapja. Egyik metódus sem dob kivételt.
 */
export interface DataSources {
  searchInstruments(
    query: string,
    signal?: AbortSignal,
  ): Promise<ProviderResult<InstrumentCandidate[]>>;
  /** A jegyzés szolgáltatói szimbólumai a tőzsde és a ticker alapján (pl. XETR + SAP → `SAP.DEX`, `SAP:XETR`). */
  deriveProviderSymbols(
    exchangeMic: string,
    symbol: string,
  ): Promise<Readonly<Record<string, string>>>;
  /** USA-kibocsátó: ticker → SEC CIK. */
  findCompanyIdentity(ticker: string): Promise<ProviderResult<CompanyIdentity>>;
  /** Nem USA-kibocsátó: a hivatalos (GLEIF) név pontos egyezése a SEC cégnévlistájában → CIK (20-F-es cégek). */
  findCompanyByLegalName(legalName: string): Promise<ProviderResult<CompanyIdentity>>;
  /** LEI (az ESEF-kimutatásokhoz) ISIN vagy pontos kibocsátónév alapján; csak egyértelmű találattal. */
  findLei(lookup: {
    readonly isin: string | null;
    readonly name: string | null;
  }): Promise<ProviderResult<IssuerLei>>;
  latestQuote(listing: ListingContext): Promise<ProviderResult<Quote>>;
  priceHistory(listing: ListingContext, range: PriceRange): Promise<ProviderResult<PriceBar[]>>;
  dividends(listing: ListingContext): Promise<ProviderResult<DividendEvent[]>>;
  /** Felosztástörténet (üres lista = nincs felosztás). */
  splits(listing: ListingContext): Promise<ProviderResult<SplitEvent[]>>;
  statements(
    instrument: InstrumentContext,
    request: StatementRequest,
  ): Promise<ProviderResult<NormalizedStatements>>;
  fxRates(
    base: CurrencyCode,
    quotes: readonly CurrencyCode[],
    date?: IsoDate,
  ): Promise<ProviderResult<FxRate[]>>;
}
