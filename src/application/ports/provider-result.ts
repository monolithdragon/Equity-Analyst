import type { Provenance, ProviderId } from '@/domain/shared/data-point';

export type ProviderErrorCode =
  | 'NOT_FOUND'
  | 'RATE_LIMITED'
  | 'QUOTA_EXHAUSTED'
  | 'TIMEOUT'
  | 'UPSTREAM_ERROR'
  | 'INVALID_RESPONSE'
  | 'UNSUPPORTED';

/** Szolgáltatói hiba. A `message` technikai, naplózható (titok és személyes adat nélkül); a felületre nem kerül. */
export interface ProviderError {
  readonly providerId: ProviderId;
  readonly code: ProviderErrorCode;
  readonly message?: string;
  readonly httpStatus?: number;
}

/** Egy szolgáltatói hívás eredménye: validált adat forrással, vagy leképezett hiba. Az adapter nem dob kivételt. */
export type ProviderResult<T> =
  | { readonly ok: true; readonly data: T; readonly provenance: Provenance }
  | { readonly ok: false; readonly error: ProviderError };
