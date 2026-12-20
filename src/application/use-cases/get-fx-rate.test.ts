import { describe, expect, it } from 'vitest';
import { ValidationError } from '@/application/errors';
import type { FxRate } from '@/application/ports/currency-exchange-provider';
import { currencyCode } from '@/domain/shared/currency';
import { dec } from '@/domain/shared/decimal';
import { makeGetFxRate } from './get-fx-rate';
import {
  createFakeDataSources,
  createMemoryRepositories,
  fail,
  fixedClock,
  ok,
} from './test-fixtures';

const EUR = currencyCode('EUR');
const HUF = currencyCode('HUF');
const USD = currencyCode('USD');
const rate = (quote: typeof HUF, value: string, rateDate: string): FxRate => ({
  base: EUR,
  quote,
  rateDate,
  rate: dec(value),
});
const NOW = '2026-12-20T10:00:00.000Z';

async function setup(
  storedRates: FxRate[],
  fetched?: ReturnType<typeof ok<FxRate[]>> | ReturnType<typeof fail<FxRate[]>>,
) {
  const repos = createMemoryRepositories();
  await repos.fxRates.upsert(storedRates, {
    providerId: 'frankfurter',
    fetchedAt: NOW,
    delay: 'periodic',
    quality: 'A',
  });
  const dataSources = createFakeDataSources(fetched ? { fxRates: async () => fetched } : {});
  return {
    repos,
    dataSources,
    getFxRate: makeGetFxRate({ fxRates: repos.fxRates, dataSources, clock: fixedClock(NOW) }),
  };
}

describe('GetFxRate', () => {
  it('USD → HUF a tárolt EUR-bázisú árfolyamokból (domain crossRate): 365,7 / 1,0704; szolgáltató nélkül', async () => {
    const { getFxRate, dataSources } = await setup([
      rate(HUF, '365.7', '2026-12-18'),
      rate(USD, '1.0704', '2026-12-18'),
    ]);

    const result = await getFxRate.execute(USD, HUF, '2026-12-18');

    expect(result.ok && result.rate).toMatchObject({ from: 'USD', to: 'HUF', date: '2026-12-18' });
    // Független számítás (Python decimal, 34 jegy, banki kerekítés):
    expect(result.ok && result.rate.rate.toFixed()).toBe('341.6479820627802690582959641255605');
    expect(result.ok && result.source).toBe('stored');
    expect(result.ok && result.warnings).toEqual([]);
    expect(dataSources.fxRates).not.toHaveBeenCalled();
  });

  it('hétvégi napra a pénteki árfolyam FX_RATE_FROM_PREVIOUS_DAY figyelmeztetéssel; EUR-oldalnál sincs felesleges lekérés', async () => {
    const { getFxRate, dataSources } = await setup([rate(HUF, '365.7', '2026-12-18')]);
    const toHuf = await getFxRate.execute(EUR, HUF, '2026-12-20');
    expect(toHuf.ok && [toHuf.rate.rate.toFixed(), toHuf.rate.date, toHuf.warnings]).toEqual([
      '365.7',
      '2026-12-18',
      ['FX_RATE_FROM_PREVIOUS_DAY'],
    ]);
    const fromHuf = await getFxRate.execute(HUF, EUR, '2026-12-20');
    expect(fromHuf.ok && fromHuf.rate.rate.toFixed()).toBe(
      '0.002734481815695925622094613070823079',
    );
    expect(dataSources.fxRates).not.toHaveBeenCalled();
  });

  it('hiányzó árfolyam → egy lekérés mindkét pénznemre, mentés, source: provider', async () => {
    const fetched = ok(
      [rate(HUF, '365.7', '2026-12-18'), rate(USD, '1.0704', '2026-12-18')],
      'frankfurter',
    );
    const { getFxRate, dataSources, repos } = await setup([], fetched);

    const result = await getFxRate.execute(USD, HUF, '2026-12-18');

    expect(dataSources.fxRates).toHaveBeenCalledWith(EUR, [USD, HUF], '2026-12-18');
    expect(repos.fxRates.upsert).toHaveBeenLastCalledWith(
      fetched.ok ? fetched.data : [],
      expect.objectContaining({ providerId: 'frankfurter' }),
    );
    expect(result.ok && result.source).toBe('provider');
    expect(result.ok && result.rate.rate.toFixed()).toBe('341.6479820627802690582959641255605');
  });

  it('eltérő napi tárolt árfolyamok → újralekérés ugyanarra a napra', async () => {
    const fetched = ok([rate(HUF, '366', '2026-12-18'), rate(USD, '1.07', '2026-12-18')]);
    const { getFxRate, dataSources } = await setup(
      [rate(HUF, '365.7', '2026-12-18'), rate(USD, '1.0704', '2026-12-17')],
      fetched,
    );
    const result = await getFxRate.execute(USD, HUF, '2026-12-18');
    expect(dataSources.fxRates).toHaveBeenCalledTimes(1);
    expect(result.ok && result.rate.date).toBe('2026-12-18');
  });

  it('a szolgáltató nem ad adatot → NOT_FOUND; más hiba → PROVIDER_FAILED; hiányos lekérés → NOT_FOUND', async () => {
    expect(
      await (await setup([], fail('NOT_FOUND'))).getFxRate.execute(USD, HUF, '2026-12-18'),
    ).toMatchObject({ ok: false, reason: 'NOT_FOUND' });
    expect(
      await (await setup([], fail('TIMEOUT'))).getFxRate.execute(USD, HUF, '2026-12-18'),
    ).toMatchObject({
      ok: false,
      reason: 'PROVIDER_FAILED',
      messageHu: 'Az árfolyam-szolgáltató most nem érhető el.',
    });
    const partial = await setup([], ok([rate(HUF, '365.7', '2026-12-18')]));
    expect(await partial.getFxRate.execute(USD, HUF, '2026-12-18')).toMatchObject({
      ok: false,
      reason: 'NOT_FOUND',
    });
  });

  it('azonos pénznem → 1; alegység és jövőbeli / érvénytelen dátum → ValidationError', async () => {
    const { getFxRate } = await setup([rate(HUF, '365.7', '2026-12-18')]);
    const same = await getFxRate.execute(HUF, HUF, '2026-12-18');
    expect(same.ok && same.rate.rate.toFixed()).toBe('1');
    await expect(getFxRate.execute(currencyCode('GBX'), HUF, '2026-12-18')).rejects.toThrow(
      ValidationError,
    );
    await expect(getFxRate.execute(USD, HUF, '2026-12-21')).rejects.toThrow(ValidationError);
    await expect(getFxRate.execute(USD, HUF, '2026-02-30')).rejects.toThrow(ValidationError);
  });
});
