import 'server-only';
import type { Clock } from '@/application/ports/clock';
import { makeAddInstrument } from '@/application/use-cases/add-instrument';
import { makeGetFxRate } from '@/application/use-cases/get-fx-rate';
import { makeGetInstrumentOverview } from '@/application/use-cases/get-instrument-overview';
import { makeGetStockAnalysis } from '@/application/use-cases/get-stock-analysis';
import { makeListStocks } from '@/application/use-cases/list-stocks';
import { makeRecordInstrumentView } from '@/application/use-cases/record-instrument-view';
import {
  type ProviderConfiguration,
  makeGetProviderStatus,
} from '@/application/use-cases/get-provider-status';
import { makeRefreshInstrumentData } from '@/application/use-cases/refresh-instrument-data';
import { makeSearchInstruments } from '@/application/use-cases/search-instruments';
import { getServerEnv } from '@/infrastructure/config/env';
import { loadExchangeCodeMaps } from '@/infrastructure/db/repositories/exchange-code-repository';
import { createFxRateRepository } from '@/infrastructure/db/repositories/fx-repository';
import { createInstrumentRepository } from '@/infrastructure/db/repositories/instrument-repository';
import { createListingRepository } from '@/infrastructure/db/repositories/listing-repository';
import { createMarketDataRepository } from '@/infrastructure/db/repositories/market-data-repository';
import { createProviderStatusRepository } from '@/infrastructure/db/repositories/provider-status-repository';
import { createSplitRepository } from '@/infrastructure/db/repositories/split-repository';
import { createStatementRepository } from '@/infrastructure/db/repositories/statement-repository';
import { createSupabaseUpdateLogSink } from '@/infrastructure/db/repositories/update-log-repository';
import { createSupabaseAdminClient } from '@/infrastructure/db/supabase/admin-client';
import { createAlphaVantageProvider } from '@/infrastructure/providers/alpha-vantage/adapter';
import { createDataSources } from '@/infrastructure/providers/data-sources';
import { createFmpProvider } from '@/infrastructure/providers/fmp/adapter';
import { createFrankfurterProvider } from '@/infrastructure/providers/frankfurter/adapter';
import { createLeiResolver } from '@/infrastructure/providers/gleif/lei-resolver';
import { createOpenFigiProvider } from '@/infrastructure/providers/openfigi/adapter';
import type { KnownProviderId } from '@/infrastructure/providers/provider-catalog';
import {
  createSecEdgarStatementsProvider,
  createSecTickerDirectory,
} from '@/infrastructure/providers/sec-edgar/adapter';
import { createTwelveDataProvider } from '@/infrastructure/providers/twelve-data/adapter';
import { createFixtureFetchJson } from '@/infrastructure/providers/fixtures/fixture-fetch';
import { FIXTURE_ROUTES } from '@/infrastructure/providers/fixtures/fixture-routes';
import { createXbrlFilingsStatementsProvider } from '@/infrastructure/providers/xbrl-filings/adapter';
import { createSupabaseQuotaGate } from '@/infrastructure/quota/provider-quota';

const systemClock: Clock = { now: () => new Date() };

/** Fixture módban a hiányzó kulcs helyett (a szolgáltató „beállított”, de hálózatot úgysem ér el). */
const FIXTURE_KEY = 'fixture-mode';
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost']);

/** A fixture mód csak helyi Supabase mellett indulhat: rögzített (MOCK) adat éles adatbázisba nem kerülhet. */
function assertLocalSupabase(supabaseUrl: string): void {
  if (!LOCAL_HOSTS.has(new URL(supabaseUrl).hostname)) {
    throw new Error(
      'DATA_PROVIDER_MODE=fixture csak helyi Supabase-szel (127.0.0.1 / localhost) használható.',
    );
  }
}

/**
 * Kompozíciós gyökér: az egyetlen hely, ahol eldől, melyik port melyik adapterrel működik.
 * A megjelenítés (Route Handlerek, Server Actionök) csak ezen keresztül ér el use case-eket.
 *
 * Lusta és egyszeri: az első `getContainer()` betölti a tőzsdekód-megfeleltetést (`provider_exchange_codes`),
 * és felépíti az adaptereket, a fallback-láncokat (ADR-0006) és a use case-eket. Hibánál a következő hívás újrapróbál.
 * A Supabase-kliens secret kulcsos (megosztott piaci adat írása) – felhasználói adatot a use case-ek nem érintenek.
 */
async function buildContainer() {
  const env = getServerEnv();
  const client = createSupabaseAdminClient();
  const exchangeCodes = await loadExchangeCodeMaps(client);
  const codes = (providerId: KnownProviderId) =>
    exchangeCodes.get(providerId) ?? new Map<string, string>();
  const clock = systemClock;
  const fixtureMode = env.DATA_PROVIDER_MODE === 'fixture';
  if (fixtureMode) assertLocalSupabase(env.NEXT_PUBLIC_SUPABASE_URL);
  // Fixture módban (T-06-14) nincs hálózat: a kulcsok helyén jelölő érték, minden adapter a rögzített válaszokat kapja.
  const key = (value: string | undefined) => value?.trim() || (fixtureMode ? FIXTURE_KEY : '');
  const http = fixtureMode ? { fetchJson: createFixtureFetchJson(FIXTURE_ROUTES) } : {};
  const secUserAgent = key(env.SEC_USER_AGENT);

  const dataSources = createDataSources(
    {
      sec: {
        configured: secUserAgent.length > 0,
        statements: createSecEdgarStatementsProvider({ ...http, userAgent: secUserAgent, clock }),
        directory: createSecTickerDirectory({
          ...http,
          userAgent: secUserAgent,
          clock,
          exchangeCodes: codes('sec_edgar'),
        }),
      },
      xbrlFilings: createXbrlFilingsStatementsProvider({
        ...http,
        clock,
        userAgent: secUserAgent || undefined,
      }),
      openFigi: createOpenFigiProvider({
        ...http,
        clock,
        exchangeCodes: codes('openfigi'),
        apiKey: key(env.OPENFIGI_API_KEY) || undefined,
      }),
      leiResolver: createLeiResolver({ ...http, clock }),
      frankfurter: {
        ecb: createFrankfurterProvider({ ...http, source: 'ECB', clock }),
        mnb: createFrankfurterProvider({ ...http, source: 'MNB', clock }),
      },
      alphaVantage: {
        configured: key(env.ALPHA_VANTAGE_API_KEY).length > 0,
        provider: createAlphaVantageProvider({
          ...http,
          ...(fixtureMode ? { sleep: async () => undefined } : {}),
          apiKey: key(env.ALPHA_VANTAGE_API_KEY),
          clock,
          exchangeCodes: codes('alpha_vantage'),
        }),
      },
      fmp: {
        configured: key(env.FMP_API_KEY).length > 0,
        provider: createFmpProvider({
          ...http,
          apiKey: key(env.FMP_API_KEY),
          clock,
          exchangeCodes: codes('fmp'),
        }),
      },
      twelveData: {
        configured: key(env.TWELVE_DATA_API_KEY).length > 0,
        provider: createTwelveDataProvider({
          ...http,
          apiKey: key(env.TWELVE_DATA_API_KEY),
          clock,
          exchangeCodes: codes('twelve_data'),
        }),
      },
    },
    fixtureMode
      ? // A rögzített válaszok nem fogyasztanak valódi kvótát, és nem kerülnek a frissítési naplóba.
        {
          quota: { consume: async () => true },
          log: { write: async () => undefined },
          exchangeCodes,
        }
      : {
          quota: createSupabaseQuotaGate(client),
          log: createSupabaseUpdateLogSink(client),
          exchangeCodes,
        },
  );

  const repositories = {
    instruments: createInstrumentRepository(client),
    listings: createListingRepository(client),
    marketData: createMarketDataRepository(client),
    statements: createStatementRepository(client),
    fxRates: createFxRateRepository(client),
    splits: createSplitRepository(client),
  };
  const refreshInstrumentData = makeRefreshInstrumentData({ ...repositories, dataSources, clock });
  const getFxRate = makeGetFxRate({ fxRates: repositories.fxRates, dataSources, clock });

  return {
    clock,
    searchInstruments: makeSearchInstruments({ listings: repositories.listings, dataSources }),
    addInstrument: makeAddInstrument({
      ...repositories,
      dataSources,
      refreshInstrumentData,
      clock,
    }),
    refreshInstrumentData,
    getInstrumentOverview: makeGetInstrumentOverview(repositories),
    getProviderStatus: makeGetProviderStatus({
      repository: createProviderStatusRepository(client),
      configuration: providerConfiguration(env),
      clock,
    }),
    getFxRate,
    getStockAnalysis: makeGetStockAnalysis({ ...repositories, getFxRate, clock }),
    listStocks: makeListStocks(repositories),
    recordInstrumentView: makeRecordInstrumentView({
      instruments: repositories.instruments,
      clock,
    }),
  } as const;
}

/**
 * Szolgáltatónként: van-e (kötelező / opcionális) kulcs. CSAK a megléte – az érték soha nem kerül ki.
 * Fixture módban is a valódi beállítást mutatja (a kártya külön jelzi a fixture módot).
 */
function providerConfiguration(
  env: ReturnType<typeof getServerEnv>,
): Record<KnownProviderId, ProviderConfiguration> {
  const has = (value: string | undefined) => (value?.trim() ?? '').length > 0;
  const required = (value: string | undefined): ProviderConfiguration =>
    has(value) ? 'configured' : 'missing_key';
  return {
    sec_edgar: required(env.SEC_USER_AGENT),
    xbrl_filings: 'not_required',
    openfigi: has(env.OPENFIGI_API_KEY) ? 'configured' : 'optional_missing',
    gleif: 'not_required',
    frankfurter: 'not_required',
    twelve_data: required(env.TWELVE_DATA_API_KEY),
    fmp: required(env.FMP_API_KEY),
    alpha_vantage: required(env.ALPHA_VANTAGE_API_KEY),
  };
}

export type Container = Awaited<ReturnType<typeof buildContainer>>;

let containerPromise: Promise<Container> | null = null;

export function getContainer(): Promise<Container> {
  containerPromise ??= buildContainer().catch((error: unknown) => {
    containerPromise = null;
    throw error;
  });
  return containerPromise;
}
