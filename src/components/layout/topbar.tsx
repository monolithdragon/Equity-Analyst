import { Search } from 'lucide-react';
import { MobileNav } from './mobile-nav';
import { ThemeToggle } from './theme-toggle';

export function Topbar() {
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-hairline bg-surface/95 px-4 backdrop-blur">
      <MobileNav />
      {/* A globális kereső a Phase 06-ban kap működést (Command párbeszédablak, Ctrl+K). */}
      <button
        type="button"
        disabled
        title="A keresés a Phase 06-ban készül el"
        className="flex h-9 w-full max-w-md items-center gap-2 rounded-lg border border-hairline px-3 text-sm text-ink-muted"
      >
        <Search className="size-4" aria-hidden="true" />
        Keresés ticker vagy név…
        <span className="ml-auto text-xs">(Phase 06)</span>
      </button>
      <div className="ml-auto flex items-center gap-1">
        <ThemeToggle />
      </div>
    </header>
  );
}
