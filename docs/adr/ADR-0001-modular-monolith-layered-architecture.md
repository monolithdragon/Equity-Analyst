# ADR-0001: Moduláris monolit, rétegzett architektúra

- **Státusz:** Elfogadva
- **Dátum:** 2026-12-19
- **Kapcsolódó:** [04_SYSTEM_ARCHITECTURE.md](../04_SYSTEM_ARCHITECTURE.md), NFR-10

## Kontextus

Egy személyes használatú, de professzionális minőségű pénzügyi alkalmazás készül, egy kezdő fejlesztővel. A pénzügyi számításoknak
pontosnak, tesztelhetőnek és a felülettől függetlennek kell lenniük. Az adatforrások cserélődhetnek.

## Döntés

Egyetlen Next.js alkalmazás (**moduláris monolit**) négy rétegre bontva: `domain` (tiszta TypeScript képletek és típusok) ←
`application` (use case-ek és portok) ← `infrastructure` (adapterek, adatbázis) ← megjelenítés (`app`, `features`, `components`), egy kompozíciós gyökérrel (`src/server/container.ts`).
A függőségi irányt ESLint `no-restricted-imports` szabályok kényszerítik ki.

## Megfontolt alternatívák

| Alternatíva | Miért nem? |
|---|---|
| Microservice-ek / külön backend | Túlzott üzemeltetési és tanulási teher egy személyes alkalmazáshoz |
| „Lapos” Next.js projekt (logika a komponensekben) | A számítások nem lennének egységesen tesztelhetők; a felhasználó kifejezetten tiltja |
| Teljes Hexagonal / DDD, sok absztrakcióval | Túltervezés; az egyszerűsített rétegzés elég |

## Következmények

- A domain-képletek Node-ban, böngészőben és tesztben egyformán futnak (a DCF kliensoldali újraszámolása is így lehetséges).
- Kis többletmunka: portok és adapterek; ezt a fázisdokumentumok lépésenként vezetik.
- A rétegszabály megsértése lint-hibát ad.

## Felülvizsgálat

Ha az alkalmazás többfelhasználós, nyilvános szolgáltatássá válna.
