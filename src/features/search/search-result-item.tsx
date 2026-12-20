'use client';

import { Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { CommandItem } from '@/components/ui/command';
import type { SearchHit } from './use-instrument-search';

const TYPE_LABELS: Readonly<Record<'stock' | 'etf', string>> = { stock: 'Részvény', etf: 'ETF' };

/** Miért nem adható hozzá a jelölt (a felületen kiírva, a szín nem az egyetlen jelzés). */
export function notAddableReason(hit: SearchHit): string | null {
  if (hit.source === 'stored' || hit.addable) return null;
  if (hit.exchangeMic === null) return 'tőzsde ismeretlen';
  if (hit.tradingCurrency === null) return 'pénznem ismeretlen';
  return 'típus ismeretlen';
}

export function hitKey(hit: SearchHit): string {
  return `${hit.source}|${hit.listingId ?? ''}|${hit.exchangeMic ?? '-'}|${hit.symbol}`;
}

interface SearchResultItemProps {
  hit: SearchHit;
  pending: boolean;
  onSelect: (hit: SearchHit) => void;
}

/** Egy találat: név, ticker, tőzsde (MIC + név), pénznem, típus, ISIN; tárolt → megnyitás, jelölt → hozzáadás. */
export function SearchResultItem({ hit, pending, onSelect }: SearchResultItemProps) {
  const reason = notAddableReason(hit);
  const disabled = reason !== null || pending;
  return (
    <CommandItem
      value={hitKey(hit)}
      disabled={disabled}
      onSelect={() => onSelect(hit)}
      data-testid="search-result"
      className="flex items-start gap-3 py-2"
    >
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-ink">{hit.name}</p>
        <p className="truncate text-xs text-ink-muted">
          <span className="font-mono">{hit.symbol}</span>
          {' · '}
          {hit.exchangeMic ?? 'tőzsde ismeretlen'}
          {hit.exchangeName ? ` (${hit.exchangeName})` : ''}
          {' · '}
          {hit.tradingCurrency ?? 'pénznem ismeretlen'}
          {hit.isin ? ` · ISIN ${hit.isin}` : ''}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {hit.instrumentType ? (
          <Badge variant="secondary">{TYPE_LABELS[hit.instrumentType]}</Badge>
        ) : null}
        {pending ? (
          <Loader2 className="size-4 animate-spin" aria-label="Hozzáadás folyamatban" />
        ) : null}
        <span className="text-xs text-ink-muted">
          {hit.source === 'stored'
            ? 'Megnyitás'
            : reason
              ? `Nem adható hozzá: ${reason}`
              : 'Hozzáadás'}
        </span>
      </div>
    </CommandItem>
  );
}
