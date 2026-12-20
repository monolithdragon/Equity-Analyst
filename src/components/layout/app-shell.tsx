import { type ReactNode, Suspense } from 'react';
import { SidebarNav, SidebarNavLinks } from './sidebar-nav';
import { Topbar } from './topbar';

interface AppShellProps {
  children: ReactNode;
}

/** A teljes oldalkeret: oldalsáv (nagy képernyőn), felső sáv, tartalomterület. */
export function AppShell({ children }: AppShellProps) {
  return (
    <div className="flex min-h-dvh bg-page">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:rounded-md focus:bg-surface focus:px-4 focus:py-2"
      >
        Ugrás a tartalomra
      </a>
      <aside className="hidden w-60 shrink-0 border-r border-hairline bg-surface p-4 lg:block">
        <p className="mb-6 px-3 text-base font-semibold text-ink">Equity Analyst</p>
        <Suspense fallback={<SidebarNavLinks pathname={null} />}>
          <SidebarNav />
        </Suspense>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1440px] flex-1 p-4 md:p-6 lg:p-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
