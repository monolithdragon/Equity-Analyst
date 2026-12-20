import { describe, expect, it } from 'vitest';
import type { ProviderStatusRepository } from '@/application/ports/repositories';
import { makeGetProviderStatus } from './get-provider-status';
import { fixedClock } from './test-fixtures';

const repository = (
  overrides: Partial<ProviderStatusRepository> = {},
): ProviderStatusRepository => ({
  listProviders: async () => [
    {
      id: 'alpha_vantage',
      name: 'Alpha Vantage',
      requiresApiKey: true,
      isEnabled: true,
      dailyLimit: 25,
      perMinuteLimit: 5,
    },
    {
      id: 'frankfurter',
      name: 'Frankfurter',
      requiresApiKey: false,
      isEnabled: true,
      dailyLimit: null,
      perMinuteLimit: 30,
    },
    {
      id: 'fmp',
      name: 'FMP',
      requiresApiKey: true,
      isEnabled: false,
      dailyLimit: 250,
      perMinuteLimit: null,
    },
  ],
  getDailyUsage: async () => ({ alpha_vantage: 21, frankfurter: 3 }),
  getLastEvents: async () => ({
    alpha_vantage: {
      lastSuccess: {
        providerId: 'alpha_vantage',
        status: 'success',
        errorCode: null,
        httpStatus: null,
        requestedAt: '2026-12-20T09:00:00.000Z',
      },
      lastError: {
        providerId: 'alpha_vantage',
        status: 'rate_limited',
        errorCode: 'RATE_LIMITED',
        httpStatus: 200,
        requestedAt: '2026-12-20T09:30:00.000Z',
      },
    },
  }),
  ...overrides,
});

describe('GetProviderStatus', () => {
  it('szolgáltatónként beállítottság, mai felhasználás, közel-a-kerethez jelzés, utolsó siker és hiba', async () => {
    let askedDay = '';
    const status = makeGetProviderStatus({
      repository: repository({
        getDailyUsage: async (dayStart) => {
          askedDay = dayStart;
          return { alpha_vantage: 21, frankfurter: 3 };
        },
      }),
      configuration: { alpha_vantage: 'configured', frankfurter: 'not_required' },
      clock: fixedClock('2026-12-20T22:59:00.000Z'),
    });

    const summary = await status.execute();

    expect(askedDay).toBe('2026-12-20T00:00:00.000Z');
    expect(summary.dayStart).toBe('2026-12-20T00:00:00.000Z');
    expect(summary.providers).toEqual([
      {
        id: 'alpha_vantage',
        name: 'Alpha Vantage',
        configuration: 'configured',
        isEnabled: true,
        dailyLimit: 25,
        perMinuteLimit: 5,
        usedToday: 21,
        nearDailyLimit: true,
        lastSuccessAt: '2026-12-20T09:00:00.000Z',
        lastError: { at: '2026-12-20T09:30:00.000Z', code: 'RATE_LIMITED', httpStatus: 200 },
      },
      expect.objectContaining({
        id: 'frankfurter',
        configuration: 'not_required',
        usedToday: 3,
        nearDailyLimit: false,
        lastError: null,
      }),
      // Nincs a konfigurációban és kulcs kell → missing_key; nincs használat → 0, nem hiányzó.
      expect.objectContaining({
        id: 'fmp',
        configuration: 'missing_key',
        isEnabled: false,
        usedToday: 0,
        lastSuccessAt: null,
      }),
    ]);
  });

  it('a 80%-os határ: 19/25 még nem, 20/25 már közel', async () => {
    const at = async (used: number) =>
      (
        await makeGetProviderStatus({
          repository: repository({ getDailyUsage: async () => ({ alpha_vantage: used }) }),
          configuration: {},
          clock: fixedClock('2026-12-20T10:00:00.000Z'),
        }).execute()
      ).providers[0]?.nearDailyLimit;
    expect(await at(19)).toBe(false);
    expect(await at(20)).toBe(true);
  });
});
