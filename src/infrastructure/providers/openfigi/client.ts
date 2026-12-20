export const OPENFIGI_BASE_URL = 'https://api.openfigi.com/v3';

/** Csak részvénypiaci (Equity) instrumentumok – a kötvény, határidős és indexsorok eleve kimaradnak. */
const MARKET_SECTOR = 'Equity';

export interface OpenFigiRequest {
  readonly url: URL;
  readonly init: {
    readonly method: 'POST';
    readonly headers: Record<string, string>;
    readonly body: string;
  };
}

function headers(apiKey: string | undefined): Record<string, string> {
  // A kulcs csak a fejlécbe kerül, az URL-be soha (a naplóba így nem juthat).
  return apiKey
    ? { 'Content-Type': 'application/json', 'X-OPENFIGI-APIKEY': apiKey }
    : { 'Content-Type': 'application/json' };
}

/** ISIN → jegyzések (`POST /v3/mapping`, egy tétel). */
export function buildIsinMappingRequest(
  isin: string,
  apiKey: string | undefined,
  baseUrl: string = OPENFIGI_BASE_URL,
): OpenFigiRequest {
  return {
    url: new URL(`${baseUrl}/mapping`),
    init: {
      method: 'POST',
      headers: headers(apiKey),
      body: JSON.stringify([{ idType: 'ID_ISIN', idValue: isin, marketSecDes: MARKET_SECTOR }]),
    },
  };
}

/** Kulcsszavas keresés (`POST /v3/search`, csak az első oldal: legfeljebb 100 találat). */
export function buildSearchRequest(
  query: string,
  apiKey: string | undefined,
  baseUrl: string = OPENFIGI_BASE_URL,
): OpenFigiRequest {
  return {
    url: new URL(`${baseUrl}/search`),
    init: {
      method: 'POST',
      headers: headers(apiKey),
      body: JSON.stringify({ query, marketSecDes: MARKET_SECTOR }),
    },
  };
}
