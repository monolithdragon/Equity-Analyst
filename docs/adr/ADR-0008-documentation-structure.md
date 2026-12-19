# ADR-0008: Dokumentációs struktúra

- **Státusz:** Elfogadva
- **Dátum:** 2026-12-19
- **Kapcsolódó:** [00_PROJECT_OVERVIEW.md](../00_PROJECT_OVERVIEW.md)

## Kontextus

A felhasználó projektleírása kötelező `docs/` struktúrát ír elő (00–12 dokumentum + `phases/` 14 fázisdokumentummal, egyenként 21 kötelező fejezettel).
A felhasználó globális keretrendszere (UASF 2.0) `docs/project/` sablont javasol (státusz, backlog, AI-kontextus, napló, changelog, ADR).

## Döntés

- Elsődleges a felhasználó által előírt **`docs/` struktúra** (a felhasználó legfrissebb, egyértelmű döntése a magasabb prioritású).
- Bővítések: `docs/13_GLOSSARY.md` (kezdőknek), `docs/adr/` (döntések), `docs/project/` (élő projektállapot: `PROJECT_STATUS`, `TASK_BACKLOG`, `RISK_REGISTER`, `DEFINITION_OF_DONE`, `AI_CONTEXT`, `DEVELOPMENT_LOG`, `CHANGELOG`).
- A 04–13-as fázisdokumentumok kódrészletei **tervek**: a fázis indításakor (18.2/1. lépés) a valós kódállapothoz igazítva véglegesednek, és ezt a dokumentum fejléce jelzi.

## Következmények

- Egy helyen található a terv (`docs/`), a döntések (`docs/adr/`) és az aktuális állapot (`docs/project/`).
- A fázisdokumentumok fejezetszerkezetét egy ellenőrző szkript vizsgálja (Phase 00, 12).

## Felülvizsgálat

Ha a dokumentáció mérete miatt kereshetőségi probléma lép fel.
