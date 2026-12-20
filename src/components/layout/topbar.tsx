import { Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { CommandSearch } from '@/features/search/command-search';
import { DemoBadge } from '@/components/feedback/demo-badge';
import { isFixtureMode } from '@/server/data-mode';
import { MobileNav } from './mobile-nav';
import { ThemeToggle } from './theme-toggle';
import { UserMenu } from './user-menu';

export function Topbar() {
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-hairline bg-surface/95 px-4 backdrop-blur">
      <MobileNav />
      {/* Globális kereső (Phase 06, T-06-13): Command párbeszédablak, Ctrl+K / ⌘K. */}
      <CommandSearch />
      <div className="ml-auto flex items-center gap-1">
        {/* Fixture mód (T-06-14): a szolgáltatói adat rögzített tesztválaszokból jön. */}
        {isFixtureMode() ? <DemoBadge kind="MOCK" /> : null}
        <ThemeToggle />
        {/* A felhasználó a munkamenet-sütiből derül ki (kérésidőben) → Suspense (Cache Components). */}
        <Suspense fallback={<Skeleton className="size-9 rounded-md" aria-hidden="true" />}>
          <UserMenu />
        </Suspense>
      </div>
    </header>
  );
}
