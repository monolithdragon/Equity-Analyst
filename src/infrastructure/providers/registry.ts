import 'server-only';
import type {
  ProviderError,
  ProviderErrorCode,
  ProviderResult,
} from '@/application/ports/provider-result';
import type { Provenance } from '@/domain/shared/data-point';
import type { KnownProviderId, ProviderCapability } from './provider-catalog';

/** A `data_update_logs.status` értékei (M02 `update_status` enum). */
export type UpdateStatus =
  | 'success'
  | 'partial'
  | 'not_found'
  | 'rate_limited'
  | 'quota_exhausted'
  | 'failed'
  | 'skipped_fresh';

/** Egy szolgáltatói próbálkozás naplósora (`data_update_logs`). A `message` titok és személyes adat nélküli. */
export interface UpdateLogEntry {
  readonly providerId: KnownProviderId;
  readonly capability: ProviderCapability;
  readonly operation: string;
  readonly instrumentId: string | null;
  readonly listingId: string | null;
  readonly status: UpdateStatus;
  readonly httpStatus: number | null;
  readonly errorCode: string | null;
  readonly message: string | null;
  readonly durationMs: number;
}

/** A megosztott kvóta (Postgres `consume_provider_quota()`): `true` = a hívás mehet. Hibánál dobhat. */
export interface QuotaGate {
  consume(providerId: KnownProviderId, cost: number): Promise<boolean>;
}

/** A frissítési napló írója. Hibánál dobhat – a registry ezt elnyeli, a lánc nem áll meg miatta. */
export interface UpdateLogSink {
  write(entry: UpdateLogEntry): Promise<void>;
}

export interface ChainStep<P> {
  readonly providerId: KnownProviderId;
  readonly provider: P;
  /** Hívható-e egyáltalán (pl. van-e API-kulcs). */
  readonly isConfigured: boolean;
  /** Támogatja-e a kérés tárgyát (pl. a tőzsdét). Alapértelmezés: igen. */
  readonly supports?: boolean;
  /** Ennyi egységet foglal a kvótából (alapértelmezés: 1). */
  readonly quotaCost?: number;
}

export type SkipReason =
  'NOT_CONFIGURED' | 'UNSUPPORTED' | 'QUOTA_EXHAUSTED' | 'QUOTA_CHECK_FAILED';

/** Egy lépés sorsa a láncban (diagnosztikához és a tesztekhez; a felületre nem kerül). */
export type ChainAttempt =
  | {
      readonly providerId: KnownProviderId;
      readonly outcome: 'skipped';
      readonly reason: SkipReason;
    }
  | {
      readonly providerId: KnownProviderId;
      readonly outcome: 'success';
      readonly durationMs: number;
    }
  | {
      readonly providerId: KnownProviderId;
      readonly outcome: 'failed';
      readonly reason: ProviderErrorCode;
      readonly durationMs: number;
    };

/**
 * Mezőnkénti pótlás: ha az első sikeres eredmény hiányos, a lánc a következő szolgáltatóval folytatódik,
 * és a `combine` csak a hiányzó mezőket tölti ki (a már meglévő értéket nem írja felül).
 */
export interface ChainSupplement<T> {
  isComplete(data: T): boolean;
  combine(current: T, next: T): T;
}

export interface ChainRequest<P, T> {
  readonly capability: ProviderCapability;
  /** Rövid műveletnév a naplóba, pl. `getLatestQuote`. */
  readonly operation: string;
  readonly steps: readonly ChainStep<P>[];
  readonly call: (provider: P, signal?: AbortSignal) => Promise<ProviderResult<T>>;
  readonly subject?: { readonly instrumentId?: string; readonly listingId?: string };
  readonly supplement?: ChainSupplement<T>;
  readonly signal?: AbortSignal;
}

export type ChainResult<T> =
  | {
      readonly ok: true;
      readonly data: T;
      /** Az elsődleges (első sikeres) forrás. */
      readonly provenance: Provenance;
      /** A hiányzó mezőket pótló további források, sorrendben. */
      readonly supplementedBy: readonly Provenance[];
      readonly attempts: readonly ChainAttempt[];
    }
  | {
      readonly ok: false;
      readonly error: ProviderError;
      readonly attempts: readonly ChainAttempt[];
    };

export interface ChainDependencies {
  readonly quota: QuotaGate;
  readonly log: UpdateLogSink;
  /** Monoton időforrás ms-ban (alapértelmezés: `performance.now`). */
  readonly now?: () => number;
  /** Belső hiba (napló- vagy kvótaírás) jelzése; csak eseménynév és szolgáltató, részletek nélkül. */
  readonly onInternalError?: (event: InternalErrorEvent) => void;
}

export interface InternalErrorEvent {
  readonly event: 'update_log_write_failed' | 'quota_check_failed' | 'adapter_threw';
  readonly providerId: KnownProviderId;
  readonly errorName: string;
}

/** A registry által előállított (nem egy szolgáltatótól származó) hiba szolgáltató-azonosítója. */
export const REGISTRY_PROVIDER_ID = 'registry';

const MAX_LOG_MESSAGE_LENGTH = 500;
const SECRET_PARAMETER = /\b(api[_-]?key|apikey|token|access[_-]?token|key)=([^&\s"']+)/gi;

/** Naplóüzenet tisztítása: a kulcsszerű paraméterek értéke kitakarva, a hossz legfeljebb 500 karakter. */
export function sanitizeLogMessage(message: string | undefined): string | null {
  if (message === undefined || message.trim() === '') return null;
  const redacted = message.replace(SECRET_PARAMETER, '$1=***');
  return redacted.length > MAX_LOG_MESSAGE_LENGTH
    ? `${redacted.slice(0, MAX_LOG_MESSAGE_LENGTH - 1)}…`
    : redacted;
}

/** `ProviderErrorCode` → `update_status`. */
export function updateStatusForError(code: ProviderErrorCode): UpdateStatus {
  switch (code) {
    case 'NOT_FOUND':
      return 'not_found';
    case 'RATE_LIMITED':
      return 'rate_limited';
    case 'QUOTA_EXHAUSTED':
      return 'quota_exhausted';
    case 'TIMEOUT':
    case 'UPSTREAM_ERROR':
    case 'INVALID_RESPONSE':
    case 'UNSUPPORTED':
      return 'failed';
  }
}

function errorName(error: unknown): string {
  return error instanceof Error ? error.name : typeof error;
}

function registryError(code: ProviderErrorCode, message: string): ProviderError {
  return { providerId: REGISTRY_PROVIDER_ID, code, message };
}

const defaultInternalErrorHandler = (event: InternalErrorEvent) => {
  console.error(JSON.stringify(event));
};

/**
 * Fallback-lánc futtatása egy képességre (docs/04_SYSTEM_ARCHITECTURE.md 8. fejezet, ADR-0005).
 *
 * Lépésenként: kihagyás, ha nincs beállítva / nem támogatott / a kvóta kimerült → kvótafoglalás → hívás →
 * napló. Siker esetén visszatér (vagy pótlás módban folytatja, amíg az eredmény hiányos). Hibánál a
 * következő szolgáltató jön. Ha egyik sem ad adatot: az utolsó szolgáltatói hiba; ha senkit sem lehetett
 * hívni: `QUOTA_EXHAUSTED` (ha kvóta miatt maradt ki valaki), egyébként `UNSUPPORTED`. Nem dob kivételt.
 */
export async function runChain<P, T>(
  request: ChainRequest<P, T>,
  dependencies: ChainDependencies,
): Promise<ChainResult<T>> {
  const now = dependencies.now ?? (() => performance.now());
  const reportInternal = dependencies.onInternalError ?? defaultInternalErrorHandler;
  const attempts: ChainAttempt[] = [];
  const supplementedBy: Provenance[] = [];
  let current: { data: T; provenance: Provenance } | null = null;
  let lastError: ProviderError | null = null;
  let skippedForQuota = false;

  const writeLog = async (
    entry: Omit<UpdateLogEntry, 'capability' | 'operation' | 'instrumentId' | 'listingId'>,
  ) => {
    try {
      await dependencies.log.write({
        capability: request.capability,
        operation: request.operation,
        instrumentId: request.subject?.instrumentId ?? null,
        listingId: request.subject?.listingId ?? null,
        ...entry,
      });
    } catch (error) {
      reportInternal({
        event: 'update_log_write_failed',
        providerId: entry.providerId,
        errorName: errorName(error),
      });
    }
  };

  for (const step of request.steps) {
    if (request.signal?.aborted) break;
    if (current && request.supplement?.isComplete(current.data)) break;

    const { providerId } = step;
    if (!step.isConfigured) {
      attempts.push({ providerId, outcome: 'skipped', reason: 'NOT_CONFIGURED' });
      continue;
    }
    if (step.supports === false) {
      attempts.push({ providerId, outcome: 'skipped', reason: 'UNSUPPORTED' });
      continue;
    }

    let allowed: boolean;
    try {
      allowed = await dependencies.quota.consume(providerId, step.quotaCost ?? 1);
    } catch (error) {
      // Ha a kvóta nem ellenőrizhető, nem hívjuk a külső API-t (a keret védelme fontosabb).
      reportInternal({ event: 'quota_check_failed', providerId, errorName: errorName(error) });
      attempts.push({ providerId, outcome: 'skipped', reason: 'QUOTA_CHECK_FAILED' });
      continue;
    }
    if (!allowed) {
      skippedForQuota = true;
      attempts.push({ providerId, outcome: 'skipped', reason: 'QUOTA_EXHAUSTED' });
      await writeLog({
        providerId,
        status: 'quota_exhausted',
        httpStatus: null,
        errorCode: 'QUOTA_EXHAUSTED',
        message: null,
        durationMs: 0,
      });
      continue;
    }

    const startedAt = now();
    let result: ProviderResult<T>;
    try {
      result = await request.call(step.provider, request.signal);
    } catch (error) {
      // Az adapter-szerződés szerint nem dobhatna; védekezésként hibaként kezeljük.
      reportInternal({ event: 'adapter_threw', providerId, errorName: errorName(error) });
      result = {
        ok: false,
        error: {
          providerId,
          code: 'UPSTREAM_ERROR',
          message: `adapter threw: ${errorName(error)}`,
        },
      };
    }
    const durationMs = Math.max(0, Math.round(now() - startedAt));

    if (result.ok) {
      attempts.push({ providerId, outcome: 'success', durationMs });
      await writeLog({
        providerId,
        status: 'success',
        httpStatus: null,
        errorCode: null,
        message: null,
        durationMs,
      });
      if (!current) {
        current = { data: result.data, provenance: result.provenance };
        if (!request.supplement) break;
      } else if (request.supplement) {
        current = {
          data: request.supplement.combine(current.data, result.data),
          provenance: current.provenance,
        };
        supplementedBy.push(result.provenance);
      }
      continue;
    }

    lastError = result.error;
    attempts.push({ providerId, outcome: 'failed', reason: result.error.code, durationMs });
    // A hívó szakította meg (pl. a keresőmezőbe tovább gépeltek): ez nem a szolgáltató hibája, ezért
    // nem kerül a naplóba (a Beállítások oldalon nem jelenne meg hamis „Szolgáltatói hiba”), és a lánc megáll.
    if (request.signal?.aborted) break;
    await writeLog({
      providerId,
      status: updateStatusForError(result.error.code),
      httpStatus: result.error.httpStatus ?? null,
      errorCode: result.error.code,
      message: sanitizeLogMessage(result.error.message),
      durationMs,
    });
  }

  if (current) {
    return {
      ok: true,
      data: current.data,
      provenance: current.provenance,
      supplementedBy,
      attempts,
    };
  }
  if (lastError) return { ok: false, error: lastError, attempts };
  if (request.signal?.aborted) {
    return { ok: false, error: registryError('UPSTREAM_ERROR', 'aborted by caller'), attempts };
  }
  if (skippedForQuota) {
    return {
      ok: false,
      error: registryError('QUOTA_EXHAUSTED', 'every eligible provider is out of quota'),
      attempts,
    };
  }
  return {
    ok: false,
    error: registryError('UNSUPPORTED', 'no configured provider supports this request'),
    attempts,
  };
}
