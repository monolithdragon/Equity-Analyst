export const XBRL_FILINGS_BASE_URL = 'https://filings.xbrl.org';

/**
 * A filings.xbrl.org API-hívásainak (bejelentéslista, entitáskeresés) időkorlátja és újrapróbálása.
 * Az élő próbán (T-06-16) a szolgáltató 9–13 s alatt válaszolt, így a közös 10 s-os korlát rendszeresen
 * TIMEOUT-ot adott. Egy újrapróbálás: a legrosszabb eset ~41 s marad (a közös 2 újrapróbálással ~60 s lenne).
 */
export const XBRL_API_REQUEST_OPTIONS = { timeoutMs: 20_000, retryDelaysMs: [1_000] } as const;

const LEI_PATTERN = /^[A-Z0-9]{20}$/;
/** Egy listaoldalon ennyi bejelentés (évente 1–2 nyelvi változat → ~10 év). */
const FILINGS_PAGE_SIZE = 20;

export function isLei(value: string): boolean {
  return LEI_PATTERN.test(value);
}

/** A kibocsátó bejelentései, a legújabb fordulónappal kezdve. */
export function entityFilingsUrl(lei: string, baseUrl: string = XBRL_FILINGS_BASE_URL): URL {
  const url = new URL(`${baseUrl}/api/entities/${lei}/filings`);
  url.searchParams.set('sort', '-period_end');
  url.searchParams.set('page[size]', String(FILINGS_PAGE_SIZE));
  return url;
}

/** A bejelentés relatív `json_url`-je → teljes URL (csak ugyanarra a hosztra mutathat). */
export function filingJsonUrl(
  jsonUrl: string,
  baseUrl: string = XBRL_FILINGS_BASE_URL,
): URL | null {
  if (!jsonUrl.startsWith('/') || jsonUrl.startsWith('//')) return null;
  return new URL(`${baseUrl}${jsonUrl}`);
}

/**
 * A kapcsolattartó e-mailt tartalmazó User-Agent: a filings.xbrl.org a rendszeres API-használóktól kéri
 * (docs/07_DATA_SOURCES.md 6.1). Ugyanazt a `SEC_USER_AGENT` értéket használjuk.
 */
export function xbrlFilingsHeaders(userAgent: string | undefined): Record<string, string> {
  return userAgent && userAgent.trim().length > 0
    ? { 'User-Agent': userAgent, Accept: 'application/json' }
    : { Accept: 'application/json' };
}
