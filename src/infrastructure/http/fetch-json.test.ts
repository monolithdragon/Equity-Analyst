import { describe, expect, it, vi } from 'vitest';
import {
  fetchJson,
  type FetchJsonDependencies,
  type HttpLogEntry,
  sanitizeUrlForLog,
} from './fetch-json';

const URL_WITH_KEY = 'https://api.example.com/v1/quote?symbol=SAP&apikey=TITKOS123';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

/** Olyan `fetch`, amely csak a megszakító jelre reagál (szimulált lassú szerver). */
const hangingFetch: typeof fetch = (_input, init) =>
  new Promise((_resolve, reject) => {
    // A valódi fetch is azonnal hibát dob, ha a jel már a hívás előtt megszakadt.
    if (init?.signal?.aborted) {
      reject(init.signal.reason);
      return;
    }
    init?.signal?.addEventListener('abort', () => reject(init.signal?.reason), { once: true });
  });

function setup(fetchImpl: typeof fetch) {
  const fetchMock = vi.fn(fetchImpl);
  const sleep = vi.fn<FetchJsonDependencies['sleep']>(async () => {});
  const logs: HttpLogEntry[] = [];
  const dependencies: Partial<FetchJsonDependencies> = {
    fetch: fetchMock,
    sleep,
    random: () => 0.5,
    log: (entry) => logs.push(entry),
  };
  return { fetchMock, sleep, logs, dependencies };
}

describe('fetchJson', () => {
  it('sikeres válasznál a státuszt és a feldolgozott JSON-t adja', async () => {
    const { dependencies } = setup(async () => jsonResponse({ price: '101.25' }));
    await expect(fetchJson(URL_WITH_KEY, { dependencies })).resolves.toEqual({
      ok: true,
      status: 200,
      json: { price: '101.25' },
    });
  });

  it('időtúllépésnél TIMEOUT, és 2× újrapróbál (összesen 3 kísérlet)', async () => {
    const { dependencies, fetchMock } = setup(hangingFetch);
    const result = await fetchJson(URL_WITH_KEY, { timeoutMs: 20, dependencies });
    expect(result).toEqual({ ok: false, error: 'TIMEOUT' });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('429-nél RATE_LIMITED, újrapróbálás nélkül', async () => {
    const { dependencies, fetchMock, sleep } = setup(async () => jsonResponse({}, 429));
    await expect(fetchJson(URL_WITH_KEY, { dependencies })).resolves.toEqual({
      ok: false,
      error: 'RATE_LIMITED',
      status: 429,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
  });

  it('503-nál 2× újrapróbál 500 és 1500 ms (+ véletlen) várakozással, majd UPSTREAM_ERROR', async () => {
    const { dependencies, fetchMock, sleep } = setup(async () => jsonResponse({}, 503));
    await expect(fetchJson(URL_WITH_KEY, { dependencies })).resolves.toEqual({
      ok: false,
      error: 'UPSTREAM_ERROR',
      status: 503,
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([600, 1600]);
  });

  it('503 után sikeres válasznál az eredmény sikeres', async () => {
    let calls = 0;
    const { dependencies, fetchMock } = setup(async () =>
      ++calls === 1 ? jsonResponse({}, 503) : jsonResponse([1]),
    );
    await expect(fetchJson(URL_WITH_KEY, { dependencies })).resolves.toEqual({
      ok: true,
      status: 200,
      json: [1],
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('404-nél NOT_FOUND, egyéb 4xx-nél UPSTREAM_ERROR – újrapróbálás nélkül', async () => {
    const notFound = setup(async () => jsonResponse({}, 404));
    await expect(
      fetchJson(URL_WITH_KEY, { dependencies: notFound.dependencies }),
    ).resolves.toMatchObject({
      error: 'NOT_FOUND',
    });
    const forbidden = setup(async () => jsonResponse({}, 403));
    await expect(
      fetchJson(URL_WITH_KEY, { dependencies: forbidden.dependencies }),
    ).resolves.toMatchObject({
      error: 'UPSTREAM_ERROR',
      status: 403,
    });
    expect(forbidden.fetchMock).toHaveBeenCalledTimes(1);
  });

  it('408-nál újrapróbál', async () => {
    const { dependencies, fetchMock } = setup(async () => jsonResponse({}, 408));
    await expect(fetchJson(URL_WITH_KEY, { dependencies })).resolves.toMatchObject({
      error: 'TIMEOUT',
      status: 408,
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('hálózati hibánál újrapróbál, majd NETWORK_ERROR', async () => {
    const { dependencies, fetchMock } = setup(async () => {
      throw new TypeError('fetch failed');
    });
    await expect(fetchJson(URL_WITH_KEY, { dependencies })).resolves.toEqual({
      ok: false,
      error: 'NETWORK_ERROR',
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('nem JSON válasznál INVALID_RESPONSE, újrapróbálás nélkül', async () => {
    const { dependencies, fetchMock } = setup(
      async () => new Response('<html>hiba</html>', { status: 200 }),
    );
    await expect(fetchJson(URL_WITH_KEY, { dependencies })).resolves.toEqual({
      ok: false,
      error: 'INVALID_RESPONSE',
      status: 200,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('a hívó megszakításánál ABORTED, újrapróbálás nélkül', async () => {
    const controller = new AbortController();
    const { dependencies, fetchMock } = setup((input, init) => {
      controller.abort();
      return hangingFetch(input, init);
    });
    await expect(
      fetchJson(URL_WITH_KEY, { signal: controller.signal, dependencies }),
    ).resolves.toEqual({
      ok: false,
      error: 'ABORTED',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('a naplóba nem kerül lekérdezési paraméter (API-kulcs)', async () => {
    const { dependencies, logs } = setup(async () => jsonResponse({}, 503));
    await fetchJson(URL_WITH_KEY, { dependencies });
    expect(logs).toHaveLength(3);
    for (const entry of logs) {
      expect(entry.url).toBe('https://api.example.com/v1/quote');
      expect(JSON.stringify(entry)).not.toContain('TITKOS123');
    }
    expect(logs.map((entry) => entry.attempt)).toEqual([1, 2, 3]);
  });
});

describe('sanitizeUrlForLog', () => {
  it('eltávolítja a lekérdezési paramétereket és a töredéket', () => {
    expect(sanitizeUrlForLog('https://x.test/a/b?key=1#frag')).toBe('https://x.test/a/b');
    expect(sanitizeUrlForLog('nem url')).toBe('[érvénytelen URL]');
  });
});
