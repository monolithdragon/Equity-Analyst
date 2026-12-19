export interface NavigationItem {
  href: string;
  label: string;
  description: string;
}

/** A főmenü egyetlen forrása: az oldalsáv, a mobilmenü és az E2E teszt is ezt használja. */
export const MAIN_NAVIGATION: readonly NavigationItem[] = [
  {
    href: '/',
    label: 'Áttekintés',
    description: 'Portfólió, figyelmeztetések és piaci összefoglaló.',
  },
  {
    href: '/stocks',
    label: 'Részvények',
    description: 'Részvények keresése és részletes elemzése.',
  },
  {
    href: '/etfs',
    label: 'ETF-ek',
    description: 'ETF-ek összetétele, költségei és teljesítménye.',
  },
  {
    href: '/portfolio',
    label: 'Portfólió',
    description: 'Saját befektetések, tranzakciók és hozamok.',
  },
  { href: '/watchlist', label: 'Figyelőlista', description: 'Követett részvények és ETF-ek.' },
  { href: '/compare', label: 'Összehasonlítás', description: 'Instrumentumok egymás mellett.' },
  { href: '/settings', label: 'Beállítások', description: 'Alapdeviza, téma, adatforrások.' },
];
