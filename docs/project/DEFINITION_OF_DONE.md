# Definition of Done

Egy **feladat** vagy **funkció** kizárólag akkor tekinthető késznek, ha mindegyik feltétel teljesül:

## Kód

- [ ] A kód elkészült, és a megfelelő architekturális rétegbe került ([04_SYSTEM_ARCHITECTURE.md](../04_SYSTEM_ARCHITECTURE.md)).
- [ ] A típusok megfelelőek: TypeScript strict, nincs indokolatlan `any`; a külső adat Zod-dal validált.
- [ ] A hibakezelés elkészült (várt hibák: `CalcResult` / `AppError`; hiba-, betöltési és üres állapot a felületen).
- [ ] Az adatkezelés ellenőrzött: hiányzó adat ≠ 0, becslés jelölve, provenance megvan, pénznem egyértelmű, Decimal a számításban.
- [ ] Pénzügyi számítás csak a `src/domain`-ben van.
- [ ] Nincs titok a kódban, a naplóban, a dokumentációban és a Gitben.

## Ellenőrzés

- [ ] A szükséges tesztek elkészültek és **ténylegesen lefutottak**: PASS (unit, komponens, integráció, E2E – a kockázattól függően).
- [ ] `npm run verify` és `npm run build` PASS.
- [ ] Nem okozott regressziót: a korábbi tesztek is PASS.
- [ ] A felhasználói felület működik (kézi próba mindkét témában; ha releváns, mobilnézetben is).
- [ ] A mock adat DEMO/MOCK jelöléssel látszik; nincs olyan funkció „késznek” jelölve, amely valós adatkapcsolatot ígér, de mockot mutat.

## Dokumentáció

- [ ] Az érintett dokumentumok frissültek (fázisdokumentum, 02–12 dokumentumok, ADR, ha döntés történt).
- [ ] A kezdő fejlesztői útmutató érthető maradt (új fogalom → [13_GLOSSARY.md](../13_GLOSSARY.md)).
- [ ] `PROJECT_STATUS.md`, `TASK_BACKLOG.md`, `AI_CONTEXT.md`, `DEVELOPMENT_LOG.md` frissítve; felhasználó által érzékelhető változásnál a `CHANGELOG.md` is.

## Fázis szintjén (kiegészítés)

- [ ] A fázisdokumentum 19. fejezetének ellenőrzőlistája és 20. fejezetének DoD-ja teljesül.
- [ ] Fáziszáró összefoglaló készült (mi készült, tesztek státusza, nyitott kérdések, következő lépés).
- [ ] A munka megáll, és a következő fázis csak a felhasználó utasítására indul.
