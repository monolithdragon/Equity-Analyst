# Architekturális döntési rekordok (ADR)

Az **ADR** egy rövid dokumentum egy fontos technikai döntésről: mi volt a probléma, mit döntöttünk, és milyen következményekkel jár.
Egy elfogadott ADR-t nem írunk át. Ha a döntés megváltozik, új ADR készül, a régi státusza pedig `Felülírva (ADR-XXXX)` lesz.

| ADR | Cím | Státusz | Dátum |
|---|---|---|---|
| [ADR-0001](ADR-0001-modular-monolith-layered-architecture.md) | Moduláris monolit, rétegzett architektúra | Elfogadva | 2026-12-19 |
| [ADR-0002](ADR-0002-nextjs-supabase-vercel-stack.md) | Next.js App Router + Supabase + Vercel | Elfogadva | 2026-12-19 |
| [ADR-0003](ADR-0003-typescript-6-pin.md) | TypeScript 6.0.3 rögzítése (nem 7.x) | Elfogadva | 2026-12-19 |
| [ADR-0004](ADR-0004-decimal-arithmetic-for-money.md) | Decimal.js, `numeric` oszlopok, szöveges szerializáció | Elfogadva | 2026-12-19 |
| [ADR-0005](ADR-0005-provider-adapters-with-fallback.md) | Adatforrás-adapterek fallback-lánccal és megosztott kvótával | Elfogadva | 2026-12-19 |
| [ADR-0006](ADR-0006-mvp-data-source-selection.md) | MVP-adatforrások kiválasztása | Elfogadva (2026-12-19, Phase 06) | 2026-12-19 |
| [ADR-0007](ADR-0007-provider-agnostic-ai-with-rules-fallback.md) | Szolgáltatófüggetlen AI, validált kimenet, szabályalapú tartalék | Elfogadva (a szolgáltató a Phase 10-ben véglegesül) | 2026-12-19 |
| [ADR-0008](ADR-0008-documentation-structure.md) | Dokumentációs struktúra | Elfogadva | 2026-12-19 |
| [ADR-0009](ADR-0009-hungarian-ui-without-i18n-library.md) | Magyar felület i18n-könyvtár nélkül | Elfogadva | 2026-12-19 |
| [ADR-0010](ADR-0010-instrument-listing-identity-model.md) | Instrument + Listing azonosítási modell | Elfogadva | 2026-12-19 |
| [ADR-0011](ADR-0011-eslint-9-and-tailwind-turbopack.md) | ESLint 9.39.5 rögzítése és a Tailwind CSS Turbopack-loadere | Elfogadva | 2026-12-19 |
| [ADR-0012](ADR-0012-cache-components-enabled.md) | A Cache Components és a Partial Prefetching bekapcsolva marad | Elfogadva | 2026-12-19 |
| [ADR-0013](ADR-0013-shadcn-radix-nova-and-cn.md) | shadcn/ui „radix-nova” stílus, a `cn` csomag és a `shadcn` mint fejlesztői függőség | Elfogadva | 2026-12-19 |
| [ADR-0014](ADR-0014-reference-data-in-migrations.md) | A referenciaadat a migrációkban van, a `seed.sql` csak helyi tesztadatot tartalmaz | Elfogadva | 2026-12-19 |
| [ADR-0015](ADR-0015-financial-engine-api.md) | A pénzügyi motor API-ja: `Money`-bemenetek, zárt képletazonosítók, központi figyelmeztetéslista | Elfogadva | 2026-12-19 |
| [ADR-0016](ADR-0016-data-sources-port-and-lazy-container.md) | A szolgáltatói láncok `DataSources` porton át; lusta kompozíciós gyökér | Elfogadva | 2026-12-20 |
| [ADR-0017](ADR-0017-issuer-identifiers-via-isin.md) | Kibocsátói azonosítók (LEI, SEC CIK) ISIN-ből és hivatalos névből, csak egyértelmű egyezéssel | Elfogadva | 2026-12-20 |
| [ADR-0018](ADR-0018-isolated-e2e-database.md) | Az E2E-tesztek külön, helyi Supabase-példányon futnak | Elfogadva | 2026-12-20 |
| [ADR-0019](ADR-0019-split-adjustment.md) | Részvényfelosztás-igazítás – Alpha Vantage SPLITS + részvényszám-alapú ellenőrzés (X-16) | Elfogadva | 2026-12-20 |

Sablon: [ADR-0000-template.md](ADR-0000-template.md)
