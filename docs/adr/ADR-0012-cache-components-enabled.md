# ADR-0012: A Cache Components és a Partial Prefetching bekapcsolva marad

- **Státusz:** Elfogadva
- **Dátum:** 2026-12-19
- **Döntéshozó:** Claude Code (Phase 02 végrehajtása közben), a felhasználó fáziszáró jóváhagyásával
- **Kapcsolódó:** [04_SYSTEM_ARCHITECTURE.md](../04_SYSTEM_ARCHITECTURE.md), [PHASE_02_NEXTJS_FOUNDATION.md](../phases/PHASE_02_NEXTJS_FOUNDATION.md), [ADR-0002](ADR-0002-nextjs-supabase-vercel-stack.md)

## Kontextus

- Tény: a `create-next-app@16.5.3` a `next.config.ts`-be `cacheComponents: true` és `partialPrefetching: true` beállítást írt (a Phase 01 nyitott pontja).
- Tény (`node_modules/next/dist/docs/…/cacheComponents.md`, `partialPrefetching.md`): a hivatalos dokumentáció a kettőt **együtt** javasolja;
  a `partialPrefetching` megadása nélkül figyelmeztetés jelenik meg; a következő főverzióban mindkettő mindenhol bekapcsolt lesz, és a kapcsolók megszűnnek.
- Tény: bekapcsolt Cache Components mellett az adatlekérés **alapértelmezésben dinamikus** (minden kérésnél friss); gyorsítótárazni a `'use cache'`
  direktívával, a `cacheLife` és a `cacheTag` függvénnyel lehet. A `runtime` szegmenskonfiguráció nem használható (csak Node.js-futtatókörnyezet).
- Tény: az ügyféloldali navigáció a React `<Activity>` komponensével **megőrzi** az elhagyott oldal állapotát (pl. űrlapmezők).
- Tény (`npm run build`, Phase 02): mind a 7 oldal statikusan előrenderelődik, hiba és figyelmeztetés nélkül.

## Döntés

A `cacheComponents: true` és a `partialPrefetching: true` beállítás **változatlanul marad**. A későbbi fázisokban a gyorsítótárazás kifejezetten,
a `'use cache'` direktívával történik (pl. a Phase 06 piaci adatainál), nem a régi `fetch`-alapú `revalidate`-mintával.

## Megfontolt alternatívák

| Alternatíva | Előny | Hátrány | Miért nem? |
|---|---|---|---|
| Kikapcsolás (`cacheComponents: false`) | A régebbi, sok példában szereplő modell | A következő főverzióban kötelező lesz → későbbi migráció | Felesleges jövőbeli munka |
| Csak `cacheComponents`, `partialPrefetching` nélkül | – | Figyelmeztetést ad; a dokumentáció szerint csak migrációhoz való | Nincs előnye új projektben |

## Következmények

- Pozitív: a Next.js jövőbeli alapértelmezésével egyező, kifejezett (olvasható) gyorsítótárazás; gyors navigáció statikus App Shell-lel.
- Negatív / kockázat: az interneten talált régebbi Next.js-példák (`export const revalidate`, `fetch(..., { next: { revalidate } })`, `runtime`) nem
  mindig alkalmazhatók – mindig a `node_modules/next/dist/docs/` helyi dokumentációt kell követni.
- Az `<Activity>` miatt a megnyitott párbeszédablakok és effektek navigáláskor rejtve maradhatnak; a Phase 03 komponenseinél és E2E-tesztjeinél figyelni kell rá
  (lásd a Next.js „Preserving UI state” útmutatóját).

## Felülvizsgálat

Next.js-főverzióváltáskor (amikor a kapcsolók megszűnnek), illetve ha a Phase 06 adatlekérésénél a modell akadályt jelent.
