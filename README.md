# Stock & ETF Analyzer

Személyes használatú, böngészőben futó **részvény-, ETF- és portfólióelemző** webalkalmazás.
A ticker vagy a vállalatnév megadása után az alkalmazás automatikusan lekéri a pénzügyi adatokat, determinisztikus
pénzügyi motorral kiszámolja a mutatókat (DCF, értékeltség, ETF-költségek, portfólióhozam), és egy AI-modul
értelmezi az eredményt.

> **Állapot:** Phase 00 – tervezés és dokumentáció kész. A program kódja még nem készült el.
> Az aktuális állapot: [docs/project/PROJECT_STATUS.md](docs/project/PROJECT_STATUS.md)

## Hol kezdjem?

1. [docs/00_PROJECT_OVERVIEW.md](docs/00_PROJECT_OVERVIEW.md) – mi ez a projekt, és hogyan épül fel a dokumentáció.
2. [docs/01_BEGINNER_GUIDE.md](docs/01_BEGINNER_GUIDE.md) – kezdőknek szóló útmutató a fejlesztés követéséhez.
3. [docs/phases/](docs/phases/) – a fejlesztés 14 fázisa, mindegyik külön, lépésenként követhető dokumentumban.

## Technológia röviden

Next.js 16 (App Router) · React 19 · TypeScript 6 · Tailwind CSS 4 · shadcn/ui · Supabase (PostgreSQL, Auth) ·
Decimal.js · Zod · TanStack Query · Recharts · Vitest · Playwright.
Részletek: [docs/03_TECHNOLOGY_STACK.md](docs/03_TECHNOLOGY_STACK.md)

## Fontos figyelmeztetés

Az alkalmazás **befektetési döntéstámogató elemzést** készít, **nem személyre szabott pénzügyi tanácsadás**.
A megjelenített adatok ingyenes adatforrásokból származnak, késleltetettek vagy hiányosak lehetnek. Minden adatnál
fel van tüntetve a forrás és a dátum.
