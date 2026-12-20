import { describe, expect, it, vi } from 'vitest';
import type { ProviderResult } from '@/application/ports/provider-result';
import type { Provenance } from '@/domain/shared/data-point';
import type { KnownProviderId } from './provider-catalog';
import {
  type ChainDependencies,
  type ChainStep,
  type InternalErrorEvent,
  REGISTRY_PROVIDER_ID,
  runChain,
  sanitizeLogMessage,
  type UpdateLogEntry,
  updateStatusForError,
} from './registry';

interface FakeQuote {
  price: string;
  currency: string | null;
}

interface FakeProvider {
  get(): Promise<ProviderResult<FakeQuote>>;
}

function provenance(providerId: KnownProviderId): Provenance {
  return {
    providerId,
    fetchedAt: '2026-12-19T10:00:00.000Z',
    delay: 'end_of_day',
    quality: 'B',
  };
}

function okProvider(providerId: KnownProviderId, data: FakeQuote): FakeProvider {
  return {
    get: vi.fn(async () => ({ ok: true as const, data, provenance: provenance(providerId) })),
  };
}

function failingProvider(
  providerId: KnownProviderId,
  code: 'NOT_FOUND' | 'TIMEOUT' | 'RATE_LIMITED' | 'INVALID_RESPONSE',
  extra: { message?: string; httpStatus?: number } = {},
): FakeProvider {
  return {
    get: vi.fn(async () => ({ ok: false as const, error: { providerId, code, ...extra } })),
  };
}

function step(
  providerId: KnownProviderId,
  provider: FakeProvider,
  options: Partial<ChainStep<FakeProvider>> = {},
): ChainStep<FakeProvider> {
  return { providerId, provider, isConfigured: true, ...options };
}

function setup(
  options: { exhausted?: KnownProviderId[]; quotaThrows?: boolean; logThrows?: boolean } = {},
) {
  const logs: UpdateLogEntry[] = [];
  const internalErrors: InternalErrorEvent[] = [];
  const consume = vi.fn(async (providerId: KnownProviderId) => {
    if (options.quotaThrows) throw new Error('db down');
    return !(options.exhausted ?? []).includes(providerId);
  });
  let clock = 0;
  const dependencies: ChainDependencies = {
    quota: { consume },
    log: {
      write: async (entry) => {
        if (options.logThrows) throw new TypeError('insert failed');
        logs.push(entry);
      },
    },
    now: () => (clock += 25),
    onInternalError: (event) => internalErrors.push(event),
  };
  return { logs, internalErrors, consume, dependencies };
}

const call = (provider: FakeProvider) => provider.get();
const baseRequest = { capability: 'quote', operation: 'getLatestQuote', call } as const;

describe('runChain – fallback', () => {
  it('az első sikeres szolgáltatónál megáll; a többit nem hívja', async () => {
    const primary = okProvider('fmp', { price: '337.76', currency: 'USD' });
    const secondary = okProvider('twelve_data', { price: '1', currency: 'USD' });
    const { logs, consume, dependencies } = setup();

    const result = await runChain(
      { ...baseRequest, steps: [step('fmp', primary), step('twelve_data', secondary)] },
      dependencies,
    );

    expect(result.ok && result.data.price).toBe('337.76');
    expect(result.ok && result.provenance.providerId).toBe('fmp');
    expect(secondary.get).not.toHaveBeenCalled();
    expect(consume).toHaveBeenCalledTimes(1);
    expect(logs.map((entry) => [entry.providerId, entry.status])).toEqual([['fmp', 'success']]);
  });

  it('az elsődleges hibája után a tartalék adata jön, és a provenance a tartalékot mutatja', async () => {
    const primary = failingProvider('fmp', 'TIMEOUT');
    const secondary = okProvider('twelve_data', { price: '337.76001', currency: 'USD' });
    const { logs, dependencies } = setup();

    const result = await runChain(
      { ...baseRequest, steps: [step('fmp', primary), step('twelve_data', secondary)] },
      dependencies,
    );

    expect(result.ok).toBe(true);
    expect(result.ok && result.provenance.providerId).toBe('twelve_data');
    expect(logs.map((entry) => [entry.providerId, entry.status, entry.errorCode])).toEqual([
      ['fmp', 'failed', 'TIMEOUT'],
      ['twelve_data', 'success', null],
    ]);
    expect(result.attempts).toEqual([
      { providerId: 'fmp', outcome: 'failed', reason: 'TIMEOUT', durationMs: 25 },
      { providerId: 'twelve_data', outcome: 'success', durationMs: 25 },
    ]);
  });

  it('a kulcs nélküli és a piacot nem támogató szolgáltatót kvótafoglalás és napló nélkül kihagyja', async () => {
    const noKey = okProvider('twelve_data', { price: '1', currency: 'EUR' });
    const notThisMarket = okProvider('fmp', { price: '2', currency: 'EUR' });
    const fallback = okProvider('alpha_vantage', { price: '187.2', currency: 'EUR' });
    const { logs, consume, dependencies } = setup();

    const result = await runChain(
      {
        ...baseRequest,
        steps: [
          step('twelve_data', noKey, { isConfigured: false }),
          step('fmp', notThisMarket, { supports: false }),
          step('alpha_vantage', fallback),
        ],
      },
      dependencies,
    );

    expect(result.ok && result.provenance.providerId).toBe('alpha_vantage');
    expect(noKey.get).not.toHaveBeenCalled();
    expect(notThisMarket.get).not.toHaveBeenCalled();
    expect(consume).toHaveBeenCalledTimes(1);
    expect(consume).toHaveBeenCalledWith('alpha_vantage', 1);
    expect(logs).toHaveLength(1);
    expect(result.attempts.slice(0, 2)).toEqual([
      { providerId: 'twelve_data', outcome: 'skipped', reason: 'NOT_CONFIGURED' },
      { providerId: 'fmp', outcome: 'skipped', reason: 'UNSUPPORTED' },
    ]);
  });

  it('kimerült kvótánál nem hívja a szolgáltatót, naplózza, és a következőre lép', async () => {
    const exhausted = okProvider('alpha_vantage', { price: '1', currency: 'EUR' });
    const next = okProvider('fmp', { price: '2', currency: 'USD' });
    const { logs, dependencies } = setup({ exhausted: ['alpha_vantage'] });

    const result = await runChain(
      { ...baseRequest, steps: [step('alpha_vantage', exhausted), step('fmp', next)] },
      dependencies,
    );

    expect(exhausted.get).not.toHaveBeenCalled();
    expect(result.ok && result.provenance.providerId).toBe('fmp');
    expect(logs[0]).toMatchObject({
      providerId: 'alpha_vantage',
      status: 'quota_exhausted',
      errorCode: 'QUOTA_EXHAUSTED',
      durationMs: 0,
    });
  });

  it('a megadott kvótaköltséget foglalja', async () => {
    const provider = okProvider('fmp', { price: '1', currency: 'USD' });
    const { consume, dependencies } = setup();
    await runChain(
      { ...baseRequest, steps: [step('fmp', provider, { quotaCost: 3 })] },
      dependencies,
    );
    expect(consume).toHaveBeenCalledWith('fmp', 3);
  });
});

describe('runChain – ha egyik forrás sem ad adatot', () => {
  it('minden hívott szolgáltató hibázott → az utolsó szolgáltatói hiba', async () => {
    const { dependencies } = setup();
    const result = await runChain(
      {
        ...baseRequest,
        steps: [
          step('fmp', failingProvider('fmp', 'RATE_LIMITED', { httpStatus: 429 })),
          step('alpha_vantage', failingProvider('alpha_vantage', 'NOT_FOUND')),
        ],
      },
      dependencies,
    );
    expect(result.ok).toBe(false);
    expect(!result.ok && result.error).toEqual({ providerId: 'alpha_vantage', code: 'NOT_FOUND' });
  });

  it('mindenki kvóta miatt maradt ki → QUOTA_EXHAUSTED (registry-hiba)', async () => {
    const { dependencies } = setup({ exhausted: ['fmp', 'alpha_vantage'] });
    const result = await runChain(
      {
        ...baseRequest,
        steps: [
          step('fmp', okProvider('fmp', { price: '1', currency: 'USD' })),
          step('alpha_vantage', okProvider('alpha_vantage', { price: '1', currency: 'USD' })),
        ],
      },
      dependencies,
    );
    expect(!result.ok && result.error.code).toBe('QUOTA_EXHAUSTED');
    expect(!result.ok && result.error.providerId).toBe(REGISTRY_PROVIDER_ID);
  });

  it('nincs hívható szolgáltató → UNSUPPORTED', async () => {
    const { dependencies } = setup();
    const result = await runChain(
      {
        ...baseRequest,
        steps: [
          step('fmp', okProvider('fmp', { price: '1', currency: 'USD' }), { supports: false }),
        ],
      },
      dependencies,
    );
    expect(!result.ok && result.error.code).toBe('UNSUPPORTED');
  });

  it('üres lánc → UNSUPPORTED', async () => {
    const { dependencies } = setup();
    const result = await runChain({ ...baseRequest, steps: [] }, dependencies);
    expect(!result.ok && result.error.code).toBe('UNSUPPORTED');
  });
});

describe('runChain – hibatűrés', () => {
  it('ha a kvóta nem ellenőrizhető, a külső API-t NEM hívja', async () => {
    const provider = okProvider('fmp', { price: '1', currency: 'USD' });
    const { internalErrors, dependencies } = setup({ quotaThrows: true });

    const result = await runChain({ ...baseRequest, steps: [step('fmp', provider)] }, dependencies);

    expect(provider.get).not.toHaveBeenCalled();
    expect(result.attempts).toEqual([
      { providerId: 'fmp', outcome: 'skipped', reason: 'QUOTA_CHECK_FAILED' },
    ]);
    expect(internalErrors).toEqual([
      { event: 'quota_check_failed', providerId: 'fmp', errorName: 'Error' },
    ]);
  });

  it('a napló írási hibája nem állítja meg a láncot', async () => {
    const { internalErrors, dependencies } = setup({ logThrows: true });
    const result = await runChain(
      { ...baseRequest, steps: [step('fmp', okProvider('fmp', { price: '1', currency: 'USD' }))] },
      dependencies,
    );
    expect(result.ok).toBe(true);
    expect(internalErrors).toEqual([
      { event: 'update_log_write_failed', providerId: 'fmp', errorName: 'TypeError' },
    ]);
  });

  it('a kivételt dobó adaptert UPSTREAM_ERROR-ként kezeli, és továbblép', async () => {
    const throwing: FakeProvider = {
      get: vi.fn(async () => {
        throw new RangeError('bug');
      }),
    };
    const { logs, internalErrors, dependencies } = setup();
    const result = await runChain(
      {
        ...baseRequest,
        steps: [
          step('fmp', throwing),
          step('alpha_vantage', okProvider('alpha_vantage', { price: '1', currency: 'USD' })),
        ],
      },
      dependencies,
    );
    expect(result.ok && result.provenance.providerId).toBe('alpha_vantage');
    expect(logs[0]).toMatchObject({
      providerId: 'fmp',
      status: 'failed',
      errorCode: 'UPSTREAM_ERROR',
    });
    expect(internalErrors[0]).toEqual({
      event: 'adapter_threw',
      providerId: 'fmp',
      errorName: 'RangeError',
    });
  });

  it('alapértelmezésben a belső hibát egy JSON-sorként a konzolra írja, a hibaüzenet nélkül', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const result = await runChain(
        {
          ...baseRequest,
          steps: [step('fmp', okProvider('fmp', { price: '1', currency: 'USD' }))],
        },
        {
          quota: { consume: async () => true },
          log: {
            write: async () => {
              throw new Error('secret-ish details');
            },
          },
        },
      );
      expect(result.ok).toBe(true);
      expect(consoleError).toHaveBeenCalledWith(
        JSON.stringify({ event: 'update_log_write_failed', providerId: 'fmp', errorName: 'Error' }),
      );
      expect(JSON.stringify(consoleError.mock.calls)).not.toContain('secret-ish');
    } finally {
      consoleError.mockRestore();
    }
  });

  it('megszakított kérésnél nem hív szolgáltatót', async () => {
    const provider = okProvider('fmp', { price: '1', currency: 'USD' });
    const controller = new AbortController();
    controller.abort();
    const { dependencies } = setup();

    const result = await runChain(
      { ...baseRequest, steps: [step('fmp', provider)], signal: controller.signal },
      dependencies,
    );

    expect(provider.get).not.toHaveBeenCalled();
    expect(result.ok).toBe(false);
  });

  it('a hívás közben megszakított kérést nem naplózza hibaként, és nem lép a következő szolgáltatóra', async () => {
    const controller = new AbortController();
    const aborting: FakeProvider = {
      get: vi.fn(async () => {
        controller.abort();
        return {
          ok: false as const,
          error: { providerId: 'twelve_data' as const, code: 'UPSTREAM_ERROR' as const },
        };
      }),
    };
    const fallback = okProvider('fmp', { price: '1', currency: 'USD' });
    const { dependencies, logs } = setup();

    const result = await runChain(
      {
        ...baseRequest,
        steps: [step('twelve_data', aborting), step('fmp', fallback)],
        signal: controller.signal,
      },
      dependencies,
    );

    expect(result.ok).toBe(false);
    expect(fallback.get).not.toHaveBeenCalled();
    expect(logs).toEqual([]);
  });
});

describe('runChain – mezőnkénti pótlás', () => {
  const supplement = {
    isComplete: (quote: FakeQuote) => quote.currency !== null,
    combine: (current: FakeQuote, next: FakeQuote) => ({
      price: current.price,
      currency: current.currency ?? next.currency,
    }),
  };

  it('a hiányzó mezőt a következő forrás pótolja; a meglévőt nem írja felül; utána megáll', async () => {
    const primary = okProvider('openfigi', { price: '187.2', currency: null });
    const filler = okProvider('twelve_data', { price: '999', currency: 'EUR' });
    const unused = okProvider('fmp', { price: '1', currency: 'USD' });
    const { dependencies } = setup();

    const result = await runChain(
      {
        ...baseRequest,
        capability: 'search',
        operation: 'search',
        supplement,
        steps: [step('openfigi', primary), step('twelve_data', filler), step('fmp', unused)],
      },
      dependencies,
    );

    expect(result.ok && result.data).toEqual({ price: '187.2', currency: 'EUR' });
    expect(result.ok && result.provenance.providerId).toBe('openfigi');
    expect(result.ok && result.supplementedBy.map((p) => p.providerId)).toEqual(['twelve_data']);
    expect(unused.get).not.toHaveBeenCalled();
  });

  it('teljes első eredménynél nem hív további forrást', async () => {
    const primary = okProvider('twelve_data', { price: '1', currency: 'EUR' });
    const second = okProvider('fmp', { price: '2', currency: 'USD' });
    const { dependencies } = setup();

    const result = await runChain(
      { ...baseRequest, supplement, steps: [step('twelve_data', primary), step('fmp', second)] },
      dependencies,
    );

    expect(second.get).not.toHaveBeenCalled();
    expect(result.ok && result.supplementedBy).toEqual([]);
  });

  it('ha a pótló forrás hibázik, a hiányos elsődleges eredmény marad meg', async () => {
    const { dependencies } = setup();
    const result = await runChain(
      {
        ...baseRequest,
        supplement,
        steps: [
          step('openfigi', okProvider('openfigi', { price: '5', currency: null })),
          step('twelve_data', failingProvider('twelve_data', 'NOT_FOUND')),
        ],
      },
      dependencies,
    );
    expect(result.ok && result.data).toEqual({ price: '5', currency: null });
  });
});

describe('napló', () => {
  it('a tárgyat (instrumentum, jegyzés), a HTTP-státuszt és a tisztított üzenetet rögzíti', async () => {
    const { logs, dependencies } = setup();
    await runChain(
      {
        ...baseRequest,
        subject: { instrumentId: 'i-1', listingId: 'l-1' },
        steps: [
          step(
            'alpha_vantage',
            failingProvider('alpha_vantage', 'RATE_LIMITED', {
              httpStatus: 200,
              message: 'Information note for https://x.test/query?function=X&apikey=SECRET123',
            }),
          ),
        ],
      },
      dependencies,
    );
    expect(logs[0]).toEqual({
      providerId: 'alpha_vantage',
      capability: 'quote',
      operation: 'getLatestQuote',
      instrumentId: 'i-1',
      listingId: 'l-1',
      status: 'rate_limited',
      httpStatus: 200,
      errorCode: 'RATE_LIMITED',
      message: 'Information note for https://x.test/query?function=X&apikey=***',
      durationMs: 25,
    });
  });

  it('sanitizeLogMessage: kitakar, levág, az üreset null-ra cseréli', () => {
    expect(sanitizeLogMessage('token=abc&api_key=def key=ghi')).toBe(
      'token=***&api_key=*** key=***',
    );
    expect(sanitizeLogMessage('x'.repeat(600))).toHaveLength(500);
    expect(sanitizeLogMessage('   ')).toBeNull();
    expect(sanitizeLogMessage(undefined)).toBeNull();
  });

  it('updateStatusForError leképezés', () => {
    expect(updateStatusForError('NOT_FOUND')).toBe('not_found');
    expect(updateStatusForError('RATE_LIMITED')).toBe('rate_limited');
    expect(updateStatusForError('QUOTA_EXHAUSTED')).toBe('quota_exhausted');
    for (const code of ['TIMEOUT', 'UPSTREAM_ERROR', 'INVALID_RESPONSE', 'UNSUPPORTED'] as const) {
      expect(updateStatusForError(code)).toBe('failed');
    }
  });
});
