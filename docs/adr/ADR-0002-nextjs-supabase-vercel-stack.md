# ADR-0002: Next.js App Router + Supabase + Vercel

- **Státusz:** Elfogadva
- **Dátum:** 2026-12-19
- **Kapcsolódó:** [03_TECHNOLOGY_STACK.md](../03_TECHNOLOGY_STACK.md), [12_DEPLOYMENT.md](../12_DEPLOYMENT.md)

## Kontextus

A felhasználó kötelező stacket adott meg: Next.js (App Router), React, TypeScript, Tailwind, shadcn/ui, Supabase (PostgreSQL + Auth), Recharts, React Hook Form, Zod, TanStack Query, Vitest, Playwright.
Natív mobilos technológia (React Native, Expo) tilos. A költségkeret 0 Ft.

## Döntés

- **Next.js 16.5.3**, App Router, Node.js futtatókörnyezet, `src/` könyvtár, `@/*` importálias.
- **Supabase** a PostgreSQL-hez és az Auth-hoz, `@supabase/ssr` sütialapú munkamenettel, a Next.js 16 `proxy.ts` fájlján keresztül.
- **Vercel Hobby** hosting (személyes, nem kereskedelmi használat), **Supabase Free** projekt EU-régióban.
- Helyi fejlesztés: Supabase CLI + Docker.

## Megfontolt alternatívák

| Alternatíva | Miért nem? |
|---|---|
| Saját PostgreSQL + saját auth | Több üzemeltetés, több biztonsági kockázat |
| ORM (Prisma/Drizzle) | A Supabase kliens + SQL-migrációk elegendők; kevesebb függőség |
| Netlify / Cloudflare | A Vercel a Next.js natív platformja; a Hobby-feltételek megfelelnek |

## Következmények

- A Supabase Free projekt egy hét alacsony aktivitás után szüneteltetésre kerülhet → a kezelését a [12_DEPLOYMENT.md](../12_DEPLOYMENT.md) írja le.
- A Vercel Hobby kereskedelmi használatra nem alkalmas → nyilvános termék esetén csomagváltás kell.

## Felülvizsgálat

Nagy verzióváltásnál (Next.js 17) vagy a felhasználási kör változásakor.
