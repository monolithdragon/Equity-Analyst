import Link from 'next/link';
import type { ReactNode } from 'react';
import { MAIN_NAVIGATION } from '@/components/layout/navigation';

interface AppLayoutProps {
  children: ReactNode;
}

/** Ideiglenes váz: a Phase 03 AppShell komponensre cseréli. */
export default function AppLayout({ children }: Readonly<AppLayoutProps>) {
  return (
    <div className="flex min-h-dvh">
      <nav aria-label="Főmenü" className="w-60 shrink-0 border-r border-neutral-200 bg-white p-4">
        <p className="mb-6 text-lg font-semibold">Equity Analyst</p>
        <ul className="space-y-1">
          {MAIN_NAVIGATION.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="block rounded-md px-3 py-2 text-sm hover:bg-neutral-100"
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <main id="main-content" className="flex-1 p-8">
        {children}
      </main>
    </div>
  );
}
