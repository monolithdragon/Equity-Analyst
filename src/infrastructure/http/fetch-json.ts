import 'server-only';

export type FetchJsonErrorCode =
  | 'TIMEOUT'
  | 'RATE_LIMITED'
  | 'NOT_FOUND'
  | 'UPSTREAM_ERROR'
  | 'NETWORK_ERROR'
  | 'INVALID_RESPONSE'
  | 'ABORTED';

/** A JSON-hívás eredménye. A `json` szándékosan `unknown`: a hívó adapternek Zod-dal kell validálnia. */
export type FetchJsonResult =
  | { ok: true; status: number; json: unknown }
  | { ok: false; error: FetchJsonErrorCode; status?: number };

export interface HttpLogEntry {
  event: 'http_request';
  method: string;
  /** Csak origin + útvonal: a lekérdezési paraméterek (amelyekben gyakran API-kulcs van) soha nem kerülnek naplóba. */
  url: string;
  attempt: number;
  status: number | null;
  outcome: 'ok' | FetchJsonErrorCode;
  durationMs: number;
}

export interface FetchJsonDependencies {
  fetch: typeof fetch;
  sleep: (ms: number, signal?: AbortSignal) => Promise<void>;
  random: () => number;
  log: (entry: HttpLogEntry) => void;
}

export interface FetchJsonOptions {
  init?: Omit<RequestInit, 'signal'>;
  /** A hívó saját megszakító jele (pl. elavult keresés). Megszakításkor nincs újrapróbálás. */
  signal?: AbortSignal;
  timeoutMs?: number;
  /** Várakozás az egyes újrapróbálások előtt; a hossza adja az újrapróbálások számát. */
  retryDelaysMs?: readonly number[];
  dependencies?: Partial<FetchJsonDependencies>;
}

export const DEFAULT_TIMEOUT_MS = 10_000;
export const DEFAULT_RETRY_DELAYS_MS: readonly number[] = [500, 1500];
/** Véletlen többletvárakozás (0–200 ms), hogy több párhuzamos újrapróbálás ne egyszerre érkezzen. */
const MAX_JITTER_MS = 200;

const HTTP_REQUEST_TIMEOUT = 408;
const HTTP_NOT_FOUND = 404;
const HTTP_TOO_MANY_REQUESTS = 429;
const HTTP_NO_CONTENT = 204;

type AttemptOutcome = { retryable: boolean; result: FetchJsonResult };

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(done, ms);
    function done() {
      clearTimeout(timer);
      signal?.removeEventListener('abort', done);
      resolve();
    }
    signal?.addEventListener('abort', done, { once: true });
  });
}

const DEFAULT_DEPENDENCIES: FetchJsonDependencies = {
  fetch: (input, init) => fetch(input, init),
  sleep,
  random: Math.random,
  log: (entry) => console.info(JSON.stringify(entry)),
};

export function sanitizeUrlForLog(url: string | URL): string {
  try {
    const parsed = new URL(url);
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return '[érvénytelen URL]';
  }
}

function classifyStatus(status: number): AttemptOutcome | null {
  if (status === HTTP_NOT_FOUND)
    return { retryable: false, result: { ok: false, error: 'NOT_FOUND', status } };
  if (status === HTTP_TOO_MANY_REQUESTS) {
    return { retryable: false, result: { ok: false, error: 'RATE_LIMITED', status } };
  }
  if (status === HTTP_REQUEST_TIMEOUT)
    return { retryable: true, result: { ok: false, error: 'TIMEOUT', status } };
  if (status >= 500)
    return { retryable: true, result: { ok: false, error: 'UPSTREAM_ERROR', status } };
  if (status >= 400)
    return { retryable: false, result: { ok: false, error: 'UPSTREAM_ERROR', status } };
  return null;
}

async function attemptOnce(
  url: string | URL,
  options: FetchJsonOptions,
  deps: FetchJsonDependencies,
): Promise<AttemptOutcome> {
  const timeoutSignal = AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const signal = options.signal ? AbortSignal.any([options.signal, timeoutSignal]) : timeoutSignal;

  const abortedOutcome = (): AttemptOutcome =>
    timeoutSignal.aborted
      ? { retryable: true, result: { ok: false, error: 'TIMEOUT' } }
      : { retryable: false, result: { ok: false, error: 'ABORTED' } };

  let response: Response;
  try {
    response = await deps.fetch(url, { ...options.init, signal });
  } catch {
    if (signal.aborted) return abortedOutcome();
    return { retryable: true, result: { ok: false, error: 'NETWORK_ERROR' } };
  }

  const failed = classifyStatus(response.status);
  if (failed) {
    // A nem használt választörzset eldobjuk, hogy a kapcsolat felszabaduljon.
    await response.body?.cancel().catch(() => undefined);
    return failed;
  }
  if (response.status === HTTP_NO_CONTENT) {
    return { retryable: false, result: { ok: true, status: response.status, json: null } };
  }

  try {
    const json: unknown = await response.json();
    return { retryable: false, result: { ok: true, status: response.status, json } };
  } catch {
    if (signal.aborted) return abortedOutcome();
    return {
      retryable: false,
      result: { ok: false, error: 'INVALID_RESPONSE', status: response.status },
    };
  }
}

/**
 * JSON-lekérés időkorláttal, újrapróbálással és hibaleképezéssel. Nem dob kivételt.
 *
 * - Időkorlát: alapértelmezés 10 000 ms kísérletenként.
 * - Újrapróbálás (legfeljebb 2×, 500 ms, majd 1500 ms + 0–200 ms): hálózati hiba, 5xx, 408, időtúllépés.
 * - Nincs újrapróbálás: 404, 429, egyéb 4xx, érvénytelen JSON, a hívó általi megszakítás.
 */
export async function fetchJson(
  url: string | URL,
  options: FetchJsonOptions = {},
): Promise<FetchJsonResult> {
  const deps: FetchJsonDependencies = { ...DEFAULT_DEPENDENCIES, ...options.dependencies };
  const retryDelays = options.retryDelaysMs ?? DEFAULT_RETRY_DELAYS_MS;
  const method = options.init?.method ?? 'GET';
  const logUrl = sanitizeUrlForLog(url);

  for (let attempt = 1; ; attempt++) {
    if (options.signal?.aborted) return { ok: false, error: 'ABORTED' };

    const startedAt = performance.now();
    const outcome = await attemptOnce(url, options, deps);
    deps.log({
      event: 'http_request',
      method,
      url: logUrl,
      attempt,
      status: outcome.result.ok ? outcome.result.status : (outcome.result.status ?? null),
      outcome: outcome.result.ok ? 'ok' : outcome.result.error,
      durationMs: Math.round(performance.now() - startedAt),
    });

    const delay = retryDelays[attempt - 1];
    if (!outcome.retryable || delay === undefined) return outcome.result;
    await deps.sleep(delay + Math.floor(deps.random() * MAX_JITTER_MS), options.signal);
  }
}
