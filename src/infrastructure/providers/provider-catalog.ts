/**
 * Az adatszolgáltatók és képességek zárt listája. Egyeznie kell az M02 migráció referenciaadatával
 * (`data_providers.id` és a `data_providers_capabilities_known` CHECK) – ezt a `provider-catalog.test.ts` ellenőrzi.
 */
export const PROVIDER_IDS = [
  'sec_edgar',
  'xbrl_filings',
  'openfigi',
  'gleif',
  'frankfurter',
  'twelve_data',
  'fmp',
  'alpha_vantage',
] as const;

export type KnownProviderId = (typeof PROVIDER_IDS)[number];

export const PROVIDER_CAPABILITIES = [
  'search',
  'identify',
  'quote',
  'price_history',
  'statements',
  'dividends',
  'splits',
  'etf_profile',
  'fx',
] as const;

export type ProviderCapability = (typeof PROVIDER_CAPABILITIES)[number];

export function isKnownProviderId(value: string): value is KnownProviderId {
  return (PROVIDER_IDS as readonly string[]).includes(value);
}
