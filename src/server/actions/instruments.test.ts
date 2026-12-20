import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundError, ValidationError } from '@/application/errors';

const requireUser = vi.fn();
const addExecute = vi.fn();
const refreshExecute = vi.fn();
const recordExecute = vi.fn();
const viewsRepository = { recordView: vi.fn(), listRecent: vi.fn() };
vi.mock('@/server/auth', () => ({ requireUser: () => requireUser() }));
vi.mock('@/server/user-data', () => ({ getInstrumentViewRepository: async () => viewsRepository }));
vi.mock('@/server/container', () => ({
  getContainer: async () => ({
    addInstrument: { execute: addExecute },
    refreshInstrumentData: { execute: refreshExecute },
    recordInstrumentView: { execute: recordExecute },
  }),
}));

const { addInstrumentAction, recordInstrumentViewAction, refreshInstrumentAction } =
  await import('./instruments');

const INPUT = {
  name: 'SAP SE',
  symbol: 'SAP',
  exchangeMic: 'XETR',
  tradingCurrency: 'EUR',
  instrumentType: 'stock' as const,
  sourceProviderId: 'twelve_data',
};
const LISTING_ID = '3f0c2a7e-1b2c-4d5e-8f90-123456789abc';

describe('addInstrumentAction', () => {
  beforeEach(() => {
    requireUser.mockReset().mockResolvedValue({ id: 'u-1', email: null });
    addExecute.mockReset();
  });

  it('siker: az instrumentum típusa szerinti oldal címe és a frissítés állapota', async () => {
    addExecute.mockResolvedValue({
      instrumentId: 'i-1',
      listingId: 'l-1',
      created: true,
      instrumentType: 'etf',
      refresh: { status: 'partial' },
    });
    expect(await addInstrumentAction(INPUT)).toEqual({
      status: 'ok',
      href: '/etfs/i-1',
      created: true,
      refreshStatus: 'partial',
    });
    addExecute.mockResolvedValue({
      instrumentId: 'i-2',
      listingId: 'l-2',
      created: false,
      instrumentType: 'stock',
      refresh: null,
    });
    expect(await addInstrumentAction(INPUT)).toMatchObject({
      href: '/stocks/i-2',
      created: false,
      refreshStatus: null,
    });
  });

  it('a use case magyar hibaüzenete továbbmegy; ismeretlen hiba → általános üzenet', async () => {
    addExecute.mockRejectedValueOnce(
      new ValidationError('Ez a tőzsde vagy pénznem jelenleg nem támogatott.'),
    );
    expect(await addInstrumentAction(INPUT)).toEqual({
      status: 'error',
      messageHu: 'Ez a tőzsde vagy pénznem jelenleg nem támogatott.',
    });
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    addExecute.mockRejectedValueOnce(new Error('db down'));
    expect(await addInstrumentAction(INPUT)).toEqual({
      status: 'error',
      messageHu: 'A művelet most nem sikerült. Próbáld újra később.',
    });
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain('db down');
    consoleError.mockRestore();
  });

  it('bejelentkezés nélkül a requireUser átirányít (a use case nem fut)', async () => {
    requireUser.mockRejectedValue(new Error('NEXT_REDIRECT'));
    await expect(addInstrumentAction(INPUT)).rejects.toThrow('NEXT_REDIRECT');
    expect(addExecute).not.toHaveBeenCalled();
  });
});

describe('refreshInstrumentAction', () => {
  beforeEach(() => {
    requireUser.mockReset().mockResolvedValue({ id: 'u-1', email: null });
    refreshExecute.mockReset();
  });

  it('kényszerített frissítés (force); érvénytelen azonosító → hiba a use case nélkül', async () => {
    refreshExecute.mockResolvedValue({ status: 'success', tasks: [] });
    expect(await refreshInstrumentAction(LISTING_ID)).toEqual({
      status: 'ok',
      summary: { status: 'success', tasks: [] },
    });
    expect(refreshExecute).toHaveBeenCalledWith(LISTING_ID, { force: true });
    expect(await refreshInstrumentAction('nope')).toEqual({
      status: 'error',
      messageHu: 'Ismeretlen jegyzés.',
    });
    expect(refreshExecute).toHaveBeenCalledTimes(1);
  });

  it('NotFoundError → a magyar üzenet', async () => {
    refreshExecute.mockRejectedValue(new NotFoundError('A jegyzés nem található.'));
    expect(await refreshInstrumentAction(LISTING_ID)).toEqual({
      status: 'error',
      messageHu: 'A jegyzés nem található.',
    });
  });
});

describe('recordInstrumentViewAction', () => {
  beforeEach(() => {
    requireUser.mockReset().mockResolvedValue({ id: 'u-1', email: null });
    recordExecute.mockReset().mockResolvedValue(true);
  });

  it('a felhasználó a munkamenetből jön; a kérésenkénti (RLS-es) repositoryval ír', async () => {
    await recordInstrumentViewAction(LISTING_ID);
    expect(recordExecute).toHaveBeenCalledWith({
      userId: 'u-1',
      instrumentId: LISTING_ID,
      views: viewsRepository,
    });
  });

  it('érvénytelen azonosító → nem ír; belső hiba → csendes (nem dob)', async () => {
    await recordInstrumentViewAction('nem-uuid');
    expect(recordExecute).not.toHaveBeenCalled();
    recordExecute.mockRejectedValue(new Error('db down'));
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(recordInstrumentViewAction(LISTING_ID)).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledWith(expect.stringContaining('record_instrument_view_failed'));
    log.mockRestore();
  });
});
