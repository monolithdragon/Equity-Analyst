# ADR-0009: Magyar felület i18n-könyvtár nélkül

- **Státusz:** Elfogadva
- **Dátum:** 2026-12-19
- **Kapcsolódó:** NFR-11, [09_UI_UX_DESIGN.md](../09_UI_UX_DESIGN.md)

## Kontextus

A felhasználó döntése: a felület és a dokumentáció magyar, a kód angol. Kétnyelvű felületet nem kért (post-MVP lehetőség).

## Döntés

- Nincs i18n-könyvtár (pl. next-intl). A felületi szövegek közvetlenül magyarul szerepelnek a komponensekben.
- A **pénzügyi mutatók nevei és magyarázatai** egy központi regiszterben vannak (`src/domain/formulas/registry.ts`), így egy helyen módosíthatók; az angol rövidítés (P/E, TER, FCF) megmarad, magyar magyarázattal.
- **Formázás:** `Intl` API `hu-HU` beállítással, a `src/lib/format/` segédfüggvényeken keresztül (szám, pénz, százalék, dátum).
- **URL-útvonalak angolul** (`/stocks`, `/portfolio`): stabil technikai azonosítók, ékezetproblémák nélkül.
- `<html lang="hu">`.

## Megfontolt alternatívák

| Alternatíva | Miért nem? |
|---|---|
| next-intl már most | Extra komplexitás egy egynyelvű alkalmazásnál (KISS) |
| Magyar URL-ek (`/reszvenyek`) | Ékezetkezelés, kevésbé megszokott technikai konvenció |

## Következmények

- Egy későbbi kétnyelvűsítés szövegkiemeléssel jár; a metrikaregiszter és a formázók ezt megkönnyítik.

## Felülvizsgálat

Ha a kétnyelvű felület igénye megjelenik.
