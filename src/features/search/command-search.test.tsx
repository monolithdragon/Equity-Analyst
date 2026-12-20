import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryProvider } from '@/components/providers/query-provider';
import type { SearchHit, SearchResult } from './use-instrument-search';

const push = vi.fn();
const addInstrumentAction = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));
vi.mock('@/server/actions/instruments', () => ({
  addInstrumentAction: (input: unknown) => addInstrumentAction(input),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() } }));

const { CommandSearch } = await import('./command-search');
const { toast } = await import('sonner');

const hit = (overrides: Partial<SearchHit>): SearchHit => ({
  source: 'provider',
  listingId: null,
  instrumentId: null,
  name: 'SAP SE',
  symbol: 'SAP',
  exchangeMic: 'XETR',
  exchangeName: null,
  tradingCurrency: 'EUR',
  instrumentType: 'stock',
  isin: 'DE0007164600',
  figi: 'BBG000BG7GX2',
  shareClassFigi: 'BBG001S6RK27',
  addable: true,
  ...overrides,
});

function mockSearch(result: SearchResult | { status: number; error: string }) {
  const fetchMock = vi.fn<typeof fetch>(async () =>
    'hits' in result
      ? new Response(JSON.stringify(result), { status: 200 })
      : new Response(JSON.stringify({ error: result.error }), { status: result.status }),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderSearch() {
  render(
    <QueryProvider>
      <CommandSearch />
    </QueryProvider>,
  );
}

async function openAndType(text: string) {
  fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
  const input = await screen.findByRole('combobox', { name: 'Instrumentum keresése' });
  fireEvent.change(input, { target: { value: text } });
  return input;
}

describe('CommandSearch', () => {
  beforeEach(() => {
    push.mockReset();
    addInstrumentAction.mockReset();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('a felső sáv gombja és a Ctrl+K is megnyitja; üresen útmutatót mutat, kérés nélkül', async () => {
    const fetchMock = mockSearch({ hits: [], remote: 'skipped', remoteProviderId: null });
    renderSearch();
    fireEvent.click(screen.getByRole('button', { name: /Keresés ticker, név vagy ISIN/ }));
    expect(await screen.findByText(/Írj be egy tickert, nevet vagy ISIN-t/)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('300 ms szünet után keres; a találatok csoportosítva, tőzsdével és pénznemmel; a pénznem nélküli jelölt nem adható hozzá', async () => {
    const fetchMock = mockSearch({
      hits: [
        hit({
          source: 'stored',
          listingId: 'l-1',
          instrumentId: 'i-1',
          exchangeName: 'Xetra (Deutsche Börse)',
          addable: false,
        }),
        hit({ exchangeMic: 'XBUD', tradingCurrency: 'HUF' }),
        hit({ exchangeMic: 'XMIL', symbol: '1SAP', tradingCurrency: null, addable: false }),
      ],
      remote: 'used',
      remoteProviderId: 'twelve_data',
    });
    renderSearch();
    await openAndType('SAP');

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1), { timeout: 2000 });
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe('/api/instruments/search?q=SAP');
    expect(await screen.findByText('Már hozzáadott')).toBeInTheDocument();
    expect(screen.getByText('Szolgáltatói találatok')).toBeInTheDocument();
    expect(screen.getAllByTestId('search-result')).toHaveLength(3);
    expect(screen.getByText(/XETR \(Xetra \(Deutsche Börse\)\)/)).toBeInTheDocument();
    expect(screen.getByText(/XBUD · HUF · ISIN DE0007164600/)).toBeInTheDocument();
    expect(screen.getByText('Nem adható hozzá: pénznem ismeretlen')).toBeInTheDocument();
  });

  it('tárolt találat kiválasztása → az instrumentum oldala', async () => {
    mockSearch({
      hits: [
        hit({
          source: 'stored',
          listingId: 'l-1',
          instrumentId: 'i-1',
          instrumentType: 'etf',
          addable: false,
        }),
      ],
      remote: 'skipped',
      remoteProviderId: null,
    });
    renderSearch();
    await openAndType('VWCE');
    fireEvent.click(await screen.findByText('Megnyitás', {}, { timeout: 2000 }));
    expect(push).toHaveBeenCalledWith('/etfs/i-1');
  });

  it('szolgáltatói jelölt → hozzáadás a teljes jelölttel és a forrással, majd átirányítás', async () => {
    mockSearch({ hits: [hit({})], remote: 'used', remoteProviderId: 'twelve_data' });
    addInstrumentAction.mockResolvedValue({
      status: 'ok',
      href: '/stocks/i-9',
      created: true,
      refreshStatus: 'success',
    });
    renderSearch();
    await openAndType('SAP');
    const addButton = await screen.findByText('Hozzáadás', {}, { timeout: 2000 });
    await act(async () => {
      fireEvent.click(addButton);
    });
    await waitFor(() => expect(push).toHaveBeenCalledWith('/stocks/i-9'));
    expect(addInstrumentAction).toHaveBeenCalledWith({
      name: 'SAP SE',
      symbol: 'SAP',
      exchangeMic: 'XETR',
      tradingCurrency: 'EUR',
      instrumentType: 'stock',
      isin: 'DE0007164600',
      figi: 'BBG000BG7GX2',
      shareClassFigi: 'BBG001S6RK27',
      sourceProviderId: 'twelve_data',
    });
    expect(toast.success).toHaveBeenCalledWith('Az instrumentum hozzáadva.');
    // Hozzáadás után a keresési gyorsítótár érvénytelen → az aktív keresés újra lekérődik (2. kérés).
    await waitFor(() => expect(vi.mocked(fetch)).toHaveBeenCalledTimes(2));
  });

  it('a hozzáadás hibája: magyar hibaüzenet, nincs átirányítás', async () => {
    mockSearch({ hits: [hit({})], remote: 'used', remoteProviderId: 'twelve_data' });
    addInstrumentAction.mockResolvedValue({
      status: 'error',
      messageHu: 'Ez a tőzsde vagy pénznem jelenleg nem támogatott.',
    });
    renderSearch();
    await openAndType('SAP');
    const addButton = await screen.findByText('Hozzáadás', {}, { timeout: 2000 });
    await act(async () => {
      fireEvent.click(addButton);
    });
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Ez a tőzsde vagy pénznem jelenleg nem támogatott.'),
    );
    expect(push).not.toHaveBeenCalled();
  });

  it('API-hiba: a szerver magyar üzenete; kimerült kvóta: megjegyzés a tárolt találatok mellett', async () => {
    mockSearch({ status: 400, error: 'A keresett kifejezés 1–64 karakter lehet.' });
    renderSearch();
    await openAndType('x');
    expect(
      await screen.findByText('A keresett kifejezés 1–64 karakter lehet.', {}, { timeout: 2000 }),
    ).toBeInTheDocument();
  });

  it('kimerült szolgáltatói kvóta → megjegyzés', async () => {
    mockSearch({
      hits: [hit({ source: 'stored', listingId: 'l-1', instrumentId: 'i-1', addable: false })],
      remote: 'quota_exhausted',
      remoteProviderId: null,
    });
    renderSearch();
    await openAndType('SAP');
    expect(
      await screen.findByText(/napi kerete elfogyott/, {}, { timeout: 2000 }),
    ).toBeInTheDocument();
  });
});
