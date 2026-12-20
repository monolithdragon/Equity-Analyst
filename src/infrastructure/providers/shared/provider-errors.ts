import type { ProviderError, ProviderErrorCode } from '@/application/ports/provider-result';
import type { FetchJsonErrorCode } from '@/infrastructure/http/fetch-json';
import type { KnownProviderId } from '@/infrastructure/providers/provider-catalog';

const FETCH_ERROR_TO_PROVIDER_ERROR: Readonly<Record<FetchJsonErrorCode, ProviderErrorCode>> = {
  TIMEOUT: 'TIMEOUT',
  RATE_LIMITED: 'RATE_LIMITED',
  NOT_FOUND: 'NOT_FOUND',
  UPSTREAM_ERROR: 'UPSTREAM_ERROR',
  NETWORK_ERROR: 'UPSTREAM_ERROR',
  INVALID_RESPONSE: 'INVALID_RESPONSE',
  ABORTED: 'UPSTREAM_ERROR',
};

/** `fetchJson`-hiba → szolgáltatói hiba. Az üzenet technikai, titok nélküli (a hibakód és a HTTP-státusz). */
export function providerErrorFromFetch(
  providerId: KnownProviderId,
  error: FetchJsonErrorCode,
  httpStatus?: number,
): ProviderError {
  return {
    providerId,
    code: FETCH_ERROR_TO_PROVIDER_ERROR[error],
    message: `http ${error}`,
    ...(httpStatus === undefined ? {} : { httpStatus }),
  };
}

export function providerError(
  providerId: KnownProviderId,
  code: ProviderErrorCode,
  message: string,
  httpStatus?: number,
): ProviderError {
  return { providerId, code, message, ...(httpStatus === undefined ? {} : { httpStatus }) };
}
