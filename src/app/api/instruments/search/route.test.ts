import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ValidationError } from '@/application/errors';

const getCurrentUser = vi.fn();
const execute = vi.fn();
vi.mock('@/server/auth', () => ({ getCurrentUser: () => getCurrentUser() }));
vi.mock('@/server/container', () => ({
  getContainer: async () => ({ searchInstruments: { execute } }),
}));

const { GET } = await import('./route');

const request = (query: string | null) =>
  new NextRequest(
    `http://localhost/api/instruments/search${query === null ? '' : `?q=${encodeURIComponent(query)}`}`,
  );

describe('GET /api/instruments/search', () => {
  beforeEach(() => {
    getCurrentUser.mockReset().mockResolvedValue({ id: 'u-1', email: null });
    execute
      .mockReset()
      .mockResolvedValue({ hits: [], remote: 'not_found', remoteProviderId: null });
  });

  it('bejelentkezés nélkül 401, magyar üzenettel; a use case nem fut', async () => {
    getCurrentUser.mockResolvedValue(null);
    const response = await GET(request('SAP'));
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: 'Bejelentkezés szükséges.' });
    expect(execute).not.toHaveBeenCalled();
  });

  it.each([null, '', '   ', 'x'.repeat(65)])('érvénytelen q (%j) → 400', async (query) => {
    const response = await GET(request(query));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'A keresett kifejezés 1–64 karakter lehet.' });
  });

  it('sikeres keresés: a levágott kifejezéssel és a kérés megszakító jelével; nem gyorsítótárazható', async () => {
    execute.mockResolvedValue({
      hits: [{ symbol: 'SAP' }],
      remote: 'used',
      remoteProviderId: 'twelve_data',
    });
    const response = await GET(request('  SAP '));
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({
      hits: [{ symbol: 'SAP' }],
      remote: 'used',
      remoteProviderId: 'twelve_data',
    });
    expect(execute).toHaveBeenCalledWith('SAP', expect.any(AbortSignal));
  });

  it('a use case ValidationError-ja → 400; más hiba → 500 általános üzenettel, a részlet nélkül', async () => {
    execute.mockRejectedValueOnce(new ValidationError('Rossz.'));
    expect((await GET(request('SAP'))).status).toBe(400);

    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    execute.mockRejectedValueOnce(new TypeError('secret detail'));
    const response = await GET(request('SAP'));
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: 'A keresés most nem érhető el. Próbáld újra később.',
    });
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain('secret detail');
    consoleError.mockRestore();
  });
});
