'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { isActivePath, MAIN_NAVIGATION } from './navigation';

interface SidebarNavProps {
  /** Navigáláskor hívódik (a mobilmenü ezzel zárja be magát). */
  onNavigate?: () => void;
}

/**
 * A menü az aktuális útvonallal. A `usePathname()` dinamikus útvonalon (pl. `/stocks/[instrumentId]`) csak
 * kérésidőben ismert, ezért a hívó `<Suspense>`-be teszi, tartalékként a `SidebarNavLinks`-szel (Cache Components).
 */
export function SidebarNav({ onNavigate }: SidebarNavProps) {
  return <SidebarNavLinks pathname={usePathname()} onNavigate={onNavigate} />;
}

/** A menü linkjei; `pathname: null` → nincs aktív jelölés (a Suspense-tartalék). */
export function SidebarNavLinks({
  pathname,
  onNavigate,
}: SidebarNavProps & { pathname: string | null }) {
  return (
    <nav aria-label="Főmenü">
      <ul className="space-y-1">
        {MAIN_NAVIGATION.map(({ href, label, icon: Icon }) => {
          const active = pathname !== null && isActivePath(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                onClick={onNavigate}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  active
                    ? 'bg-accent text-accent-foreground'
                    : 'text-ink-muted hover:bg-accent hover:text-accent-foreground',
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
