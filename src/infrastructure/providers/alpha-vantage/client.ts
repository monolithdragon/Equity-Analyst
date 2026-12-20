export const ALPHA_VANTAGE_BASE_URL = 'https://www.alphavantage.co/query';

/**
 * Legalább ennyi idő két kérés indítása között (példányonként). Az ingyenes kulcs ≤ 1 kérés/s-ot enged;
 * sűrűbb hívásra HTTP 200 + „Information” üzenet jön, és a kérés a napi 25-ös keretbe is beszámíthat (T-06-01).
 * Az 1,1 s az élő próbán (T-06-16) kevésnek bizonyult (a hálózati késés miatt a kérések sűrűbben érkeztek
 * a szolgáltatóhoz); a T-06-01 próbáján a 2 s-os köz minden kérésnél működött.
 */
export const MIN_REQUEST_INTERVAL_MS = 2_000;

/**
 * Lekérdezés-URL. Az Alpha Vantage a kulcsot csak lekérdezési paraméterként fogadja (`apikey`); a `fetchJson`
 * naplója a lekérdezési részt soha nem írja ki, és az adapter hibaüzenetébe sem kerül URL.
 */
export function buildQueryUrl(
  params: Readonly<Record<string, string>>,
  apiKey: string,
  baseUrl: string = ALPHA_VANTAGE_BASE_URL,
): URL {
  const url = new URL(baseUrl);
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
  url.searchParams.set('apikey', apiKey);
  return url;
}

/**
 * Alpha Vantage-szimbólum → tőzsdei ticker + tőzsde-utótag (pl. `SAP.DEX` → `SAP` + `DEX`).
 * Utótag csak a pont utáni 3 nagybetű; utótag nélkül USA-jegyzés (az osztályt kötőjel jelöli: `BRK-B`).
 */
export function splitSymbol(symbol: string): { ticker: string; suffix: string | null } {
  const match = /^(.+)\.([A-Z]{3})$/.exec(symbol);
  return match ? { ticker: match[1], suffix: match[2] } : { ticker: symbol, suffix: null };
}

export interface Throttle {
  /** Megvárja, hogy az előző kérés óta legalább `MIN_REQUEST_INTERVAL_MS` teljen el. */
  wait(): Promise<void>;
}

export function createThrottle(
  now: () => number,
  sleep: (ms: number) => Promise<void>,
  intervalMs: number = MIN_REQUEST_INTERVAL_MS,
): Throttle {
  let nextAllowedAt = 0;
  return {
    async wait() {
      const current = now();
      const startAt = Math.max(current, nextAllowedAt);
      nextAllowedAt = startAt + intervalMs;
      if (startAt > current) await sleep(startAt - current);
    },
  };
}
