'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

/** A részvényoldal fülei (09_UI_UX_DESIGN.md 4.2): magyar felirat, angol URL-szakasz. */
export const STOCK_TABS = [
  { segment: '', label: 'Áttekintés' },
  { segment: 'financials', label: 'Pénzügyi kimutatások' },
  { segment: 'growth', label: 'Növekedés' },
  { segment: 'profitability', label: 'Profitabilitás' },
  { segment: 'balance-sheet', label: 'Mérleg' },
  { segment: 'cash-flow', label: 'Cash flow' },
  { segment: 'valuation', label: 'Értékeltség' },
  { segment: 'dcf', label: 'DCF' },
  { segment: 'quality', label: 'Minőségi elemzés' },
  { segment: 'ai', label: 'AI-elemzés' },
] as const;

/** Az aktív fül az URL utolsó szakaszából: `/stocks/<id>` → Áttekintés, `/stocks/<id>/growth` → Növekedés. */
export function activeTabSegment(pathname: string, instrumentId: string): string {
  const base = `/stocks/${instrumentId}`;
  if (!pathname.startsWith(base)) return '';
  return pathname.slice(base.length).replace(/^\/+/, '').split('/')[0] ?? '';
}

/**
 * Fülsor linkekként (nem kliensoldali Tabs-állapot): minden fül saját URL, így könyvjelzőzhető, és a böngésző
 * „Vissza” gombja is működik. Az aktív fület `aria-current="page"` jelöli.
 */
export function StockTabs({ instrumentId }: { instrumentId: string }) {
  const active = activeTabSegment(usePathname(), instrumentId);
  return (
    <nav aria-label="Részvényelemzés fülei" className="overflow-x-auto border-b border-hairline">
      <ul className="flex min-w-max gap-1">
        {STOCK_TABS.map((tab) => {
          const isActive = tab.segment === active;
          const href = tab.segment
            ? `/stocks/${instrumentId}/${tab.segment}`
            : `/stocks/${instrumentId}`;
          return (
            <li key={tab.segment || 'overview'}>
              <Link
                href={href}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  '-mb-px inline-flex h-10 items-center border-b-2 px-3 text-sm whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                  isActive
                    ? 'border-primary font-medium text-ink'
                    : 'border-transparent text-ink-muted hover:text-ink',
                )}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Statikus fülsor a `Suspense` idejére (a `usePathname` dinamikus útvonalon felfüggeszthet). */
export function StockTabsFallback({ instrumentId }: { instrumentId: string }) {
  return (
    <nav aria-label="Részvényelemzés fülei" className="overflow-x-auto border-b border-hairline">
      <ul className="flex min-w-max gap-1">
        {STOCK_TABS.map((tab) => (
          <li key={tab.segment || 'overview'}>
            <Link
              href={
                tab.segment ? `/stocks/${instrumentId}/${tab.segment}` : `/stocks/${instrumentId}`
              }
              className="-mb-px inline-flex h-10 items-center border-b-2 border-transparent px-3 text-sm whitespace-nowrap text-ink-muted"
            >
              {tab.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
