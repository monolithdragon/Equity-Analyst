import 'server-only';
import type { Clock } from '@/application/ports/clock';
import type {
  FinancialStatementsProvider,
  NormalizedStatements,
} from '@/application/ports/financial-statements-provider';
import type { ProviderResult } from '@/application/ports/provider-result';
import { fetchJson as defaultFetchJson } from '@/infrastructure/http/fetch-json';
import {
  providerError,
  providerErrorFromFetch,
} from '@/infrastructure/providers/shared/provider-errors';
import {
  entityFilingsUrl,
  filingJsonUrl,
  isLei,
  XBRL_API_REQUEST_OPTIONS,
  XBRL_FILINGS_BASE_URL,
  xbrlFilingsHeaders,
} from './client';
import {
  type ExtractWithSource,
  extractFiling,
  filingDate,
  mergeFilingExtracts,
  selectFilings,
} from './normalize';
import { FilingsResponseSchema, XbrlJsonSchema } from './schemas';

const PROVIDER_ID = 'xbrl_filings';
const MAX_LIMIT = 10;
/** Egy lekérésben legfeljebb ennyi jelentést töltünk le (egy jelentés 10–20 MB, és 2 évet tartalmaz). */
const MAX_FILINGS_PER_REQUEST = 4;
/** A nagy xBRL-JSON fájlokhoz hosszabb időkorlát kell, mint az alapértelmezett 10 s. */
const REPORT_TIMEOUT_MS = 30_000;

export interface XbrlFilingsDependencies {
  readonly clock: Clock;
  /** Kapcsolattartó e-mailt tartalmazó User-Agent (a SEC_USER_AGENT értéke); opcionális. */
  readonly userAgent?: string;
  readonly fetchJson?: typeof defaultFetchJson;
  readonly baseUrl?: string;
}

/**
 * EU/EGT éves IFRS-kimutatások a filings.xbrl.org ESEF-gyűjteményéből (A minőség; ADR-0006), LEI alapján.
 * Lépések: bejelentéslista → fordulónaponként egy jelentés kiválasztása → a legújabb jelentés(ek) xBRL-JSON-ja
 * → normalizálás → összefésülés. Csak `FY`. A német és ír kibocsátók hiányoznak a gyűjteményből (T-06-01).
 */
export function createXbrlFilingsStatementsProvider(
  deps: XbrlFilingsDependencies,
): FinancialStatementsProvider {
  const fetchJson = deps.fetchJson ?? defaultFetchJson;
  const baseUrl = deps.baseUrl ?? XBRL_FILINGS_BASE_URL;
  const headers = xbrlFilingsHeaders(deps.userAgent);

  return {
    id: PROVIDER_ID,
    async getStatements(instrument, request): Promise<ProviderResult<NormalizedStatements>> {
      const lei = instrument.identifier.trim().toUpperCase();
      if (instrument.identifierType !== 'LEI' || !isLei(lei)) {
        return {
          ok: false,
          error: providerError(PROVIDER_ID, 'UNSUPPORTED', 'a valid LEI is required'),
        };
      }
      if (
        !request.periodTypes.includes('FY') ||
        !Number.isInteger(request.limit) ||
        request.limit < 1 ||
        request.limit > MAX_LIMIT
      ) {
        return {
          ok: false,
          error: providerError(PROVIDER_ID, 'UNSUPPORTED', 'only FY periods with limit 1-10'),
        };
      }

      const listUrl = entityFilingsUrl(lei, baseUrl);
      const list = await fetchJson(listUrl, { init: { headers }, ...XBRL_API_REQUEST_OPTIONS });
      if (!list.ok)
        return { ok: false, error: providerErrorFromFetch(PROVIDER_ID, list.error, list.status) };
      const parsedList = FilingsResponseSchema.safeParse(list.json);
      if (!parsedList.success) {
        return {
          ok: false,
          error: providerError(
            PROVIDER_ID,
            'INVALID_RESPONSE',
            'filings list does not match schema',
            list.status,
          ),
        };
      }
      const filings = selectFilings(parsedList.data.data);
      if (filings.length === 0) {
        return {
          ok: false,
          error: providerError(PROVIDER_ID, 'NOT_FOUND', 'no processable filing for this LEI'),
        };
      }

      const extracts: ExtractWithSource[] = [];
      const coveredYears = new Set<string>();
      for (const filing of filings.slice(0, MAX_FILINGS_PER_REQUEST)) {
        if (coveredYears.size >= request.limit) break;
        // A `selectFilings` csak érvényes relatív json_url-t enged át.
        const reportUrl = filingJsonUrl(filing.attributes.json_url ?? '', baseUrl) as URL;
        const report = await fetchJson(reportUrl, {
          init: { headers },
          timeoutMs: REPORT_TIMEOUT_MS,
        });
        if (!report.ok) {
          // Az első (legfrissebb) jelentés hibája a lekérés hibája; a régebbieké csak kevesebb évet jelent.
          if (extracts.length === 0)
            return {
              ok: false,
              error: providerErrorFromFetch(PROVIDER_ID, report.error, report.status),
            };
          break;
        }
        const parsedReport = XbrlJsonSchema.safeParse(report.json);
        if (!parsedReport.success) {
          if (extracts.length === 0) {
            return {
              ok: false,
              error: providerError(
                PROVIDER_ID,
                'INVALID_RESPONSE',
                'report is not xBRL-JSON',
                report.status,
              ),
            };
          }
          continue;
        }
        const extract = extractFiling(parsedReport.data);
        if (!extract) continue;
        extracts.push({
          extract,
          sourceRef: filing.attributes.sha256 ?? filing.attributes.fxo_id ?? null,
          filedAt: filingDate(filing),
        });
        for (const end of extract.periods.keys()) coveredYears.add(end);
      }

      const periods = mergeFilingExtracts(extracts, request.limit);
      if (periods.length === 0) {
        return {
          ok: false,
          error: providerError(
            PROVIDER_ID,
            'NOT_FOUND',
            'no annual statement facts in the filings',
          ),
        };
      }

      return {
        ok: true,
        data: { periods },
        provenance: {
          providerId: PROVIDER_ID,
          sourceRef: `${listUrl.origin}${listUrl.pathname}`,
          fetchedAt: deps.clock.now().toISOString(),
          asOf: periods[0]?.filedAt ?? undefined,
          delay: 'periodic',
          quality: 'A',
        },
      };
    },
  };
}
