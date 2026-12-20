'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Skeleton } from '@/components/ui/skeleton';
import {
  CommandDialog,
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandList,
} from '@/components/ui/command';
import { addInstrumentAction } from '@/server/actions/instruments';
import { hitKey, SearchResultItem } from './search-result-item';
import { useDebouncedValue } from './use-debounced-value';
import { type SearchHit, type SearchResult, useInstrumentSearch } from './use-instrument-search';

const REMOTE_NOTES: Readonly<Partial<Record<SearchResult['remote'], string>>> = {
  quota_exhausted:
    'A szolgáltatói keresés napi kerete elfogyott – csak a tárolt találatok látszanak.',
  failed: 'A szolgáltatói keresés most nem érhető el – csak a tárolt találatok látszanak.',
};

export function instrumentHref(hit: {
  instrumentType: 'stock' | 'etf' | null;
  instrumentId: string | null;
}): string | null {
  if (!hit.instrumentId) return null;
  return `/${hit.instrumentType === 'etf' ? 'etfs' : 'stocks'}/${hit.instrumentId}`;
}

/**
 * Globális kereső (T-06-13): `Ctrl+K` / `⌘K` vagy a felső sáv gombja nyitja. A kifejezés 300 ms szünet után
 * megy a szerverre (TanStack Query gyorsítótárral). Tárolt találat → az instrumentum oldala; szolgáltatói
 * jelölt → hozzáadás (Server Action, automatikus adatlekérés), majd átirányítás.
 */
export function CommandSearch() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const debounced = useDebouncedValue(query);
  const search = useInstrumentSearch(debounced);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        setOpen((current) => !current);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    setQuery('');
  }, []);

  const onSelect = useCallback(
    (hit: SearchHit) => {
      const href = instrumentHref(hit);
      if (hit.source === 'stored' && href) {
        close();
        router.push(href);
        return;
      }
      if (!hit.addable || !hit.exchangeMic || !hit.tradingCurrency || !hit.instrumentType) return;
      const key = hitKey(hit);
      setPendingKey(key);
      startTransition(async () => {
        const result = await addInstrumentAction({
          name: hit.name,
          symbol: hit.symbol,
          exchangeMic: hit.exchangeMic ?? '',
          tradingCurrency: hit.tradingCurrency ?? '',
          instrumentType: hit.instrumentType ?? 'stock',
          isin: hit.isin,
          figi: hit.figi,
          shareClassFigi: hit.shareClassFigi,
          sourceProviderId: search.data?.remoteProviderId ?? 'openfigi',
        });
        setPendingKey(null);
        if (result.status === 'error') {
          toast.error(result.messageHu);
          return;
        }
        // A gyorsítótárazott keresési eredmény elavult (a jegyzés most már „Már hozzáadott”).
        void queryClient.invalidateQueries({ queryKey: ['instrument-search'] });
        if (result.refreshStatus === 'partial' || result.refreshStatus === 'failed') {
          toast.warning('Az instrumentum hozzáadva, de nem minden adat töltődött le.');
        } else {
          toast.success(
            result.created ? 'Az instrumentum hozzáadva.' : 'Ez a jegyzés már szerepel.',
          );
        }
        close();
        router.push(result.href);
      });
    },
    [close, queryClient, router, search.data?.remoteProviderId],
  );

  const hits = search.data?.hits ?? [];
  const stored = hits.filter((hit) => hit.source === 'stored');
  const remote = hits.filter((hit) => hit.source === 'provider');
  const note = search.data ? REMOTE_NOTES[search.data.remote] : undefined;
  const waiting = query.trim().length > 0 && (query !== debounced || search.isFetching);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-9 w-full max-w-md items-center gap-2 rounded-lg border border-hairline px-3 text-sm text-ink-muted hover:bg-page focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        aria-keyshortcuts="Control+K Meta+K"
      >
        <Search className="size-4" aria-hidden="true" />
        Keresés ticker, név vagy ISIN…
        <kbd className="ml-auto hidden rounded border border-hairline px-1.5 text-xs sm:inline">
          Ctrl K
        </kbd>
      </button>

      <CommandDialog
        open={open}
        onOpenChange={(next) => (next ? setOpen(true) : close())}
        title="Instrumentum keresése"
        description="Ticker, név vagy ISIN alapján; a találat kiválasztásával megnyitod vagy hozzáadod."
      >
        <Command shouldFilter={false} label="Instrumentum keresése">
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder="Pl. SAP, OTP Bank, US0378331005"
            maxLength={64}
          />
          <CommandList>
            {query.trim().length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-ink-muted">
                Írj be egy tickert, nevet vagy ISIN-t. Az azonos ticker minden tőzsdén külön
                találat.
              </p>
            ) : waiting && hits.length === 0 ? (
              <div className="space-y-2 p-3" aria-label="Keresés folyamatban">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : search.isError ? (
              <p role="status" className="px-3 py-6 text-center text-sm text-loss">
                {search.error.message}
              </p>
            ) : (
              <>
                <CommandEmpty>
                  Nincs találat. Próbáld az ISIN-nel vagy a teljes névvel.
                </CommandEmpty>
                {stored.length > 0 ? (
                  <CommandGroup heading="Már hozzáadott">
                    {stored.map((hit) => (
                      <SearchResultItem
                        key={hitKey(hit)}
                        hit={hit}
                        pending={false}
                        onSelect={onSelect}
                      />
                    ))}
                  </CommandGroup>
                ) : null}
                {remote.length > 0 ? (
                  <CommandGroup heading="Szolgáltatói találatok">
                    {remote.map((hit) => (
                      <SearchResultItem
                        key={hitKey(hit)}
                        hit={hit}
                        pending={pendingKey === hitKey(hit)}
                        onSelect={onSelect}
                      />
                    ))}
                  </CommandGroup>
                ) : null}
                {note ? (
                  <p role="status" className="px-3 py-2 text-xs text-ink-muted">
                    {note}
                  </p>
                ) : null}
              </>
            )}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}
