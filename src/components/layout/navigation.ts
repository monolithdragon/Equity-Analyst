import {
  Briefcase,
  Eye,
  Layers,
  LayoutDashboard,
  type LucideIcon,
  Scale,
  Settings,
  TrendingUp,
} from 'lucide-react';

export interface NavigationItem {
  href: string;
  label: string;
  description: string;
  icon: LucideIcon;
}

/** A főmenü egyetlen forrása: az oldalsáv, a mobilmenü és az E2E teszt is ezt használja. */
export const MAIN_NAVIGATION: readonly NavigationItem[] = [
  {
    href: '/',
    label: 'Áttekintés',
    description: 'Portfólió, figyelmeztetések és piaci összefoglaló.',
    icon: LayoutDashboard,
  },
  {
    href: '/stocks',
    label: 'Részvények',
    description: 'Részvények keresése és részletes elemzése.',
    icon: TrendingUp,
  },
  {
    href: '/etfs',
    label: 'ETF-ek',
    description: 'ETF-ek összetétele, költségei és teljesítménye.',
    icon: Layers,
  },
  {
    href: '/portfolio',
    label: 'Portfólió',
    description: 'Saját befektetések, tranzakciók és hozamok.',
    icon: Briefcase,
  },
  {
    href: '/watchlist',
    label: 'Figyelőlista',
    description: 'Követett részvények és ETF-ek.',
    icon: Eye,
  },
  {
    href: '/compare',
    label: 'Összehasonlítás',
    description: 'Instrumentumok egymás mellett.',
    icon: Scale,
  },
  {
    href: '/settings',
    label: 'Beállítások',
    description: 'Alapdeviza, téma, adatforrások.',
    icon: Settings,
  },
];

/** Aktív-e a menüpont az adott útvonalon? A '/' csak pontos egyezésre aktív. */
export function isActivePath(pathname: string, href: string): boolean {
  if (href === '/') {
    return pathname === '/';
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}
