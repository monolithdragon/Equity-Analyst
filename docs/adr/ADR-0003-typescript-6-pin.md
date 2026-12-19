# ADR-0003: TypeScript 6.0.3 rögzítése (nem 7.x)

- **Státusz:** Elfogadva
- **Dátum:** 2026-12-19
- **Kapcsolódó:** [03_TECHNOLOGY_STACK.md 5. fejezet](../03_TECHNOLOGY_STACK.md)

## Kontextus

- Tény (npm, 2026-12-19): a `typescript` `latest` címkéje 7.1.2; a 6.x ág legutóbbi verziója 6.0.3.
- A TypeScript 7 (natív, Go nyelvű fordító, 2026. július 8.) még nem szállítja a JavaScriptből hívható fordító-API-t.
- Tény (npm): az `eslint-config-next@16.5.3` és a `typescript-eslint@8.76.0` peer-függősége `typescript: >=4.8.4 <6.1.0`.
- A Next.js dokumentációja szerint a TypeScript 7-tel csak a projekt saját `tsc` parancsán keresztül működik a típusellenőrzés.

## Döntés

A `typescript` fejlesztői függőség **pontosan 6.0.3** verzión rögzül. A `npm run typecheck` szkript `tsc --noEmit` parancsot futtat.

## Megfontolt alternatívák

| Alternatíva | Miért nem? |
|---|---|
| TypeScript 7.1.2 | A `typescript-eslint` és az `eslint-config-next` peer-tartománya kizárja; a telepítés erőltetése (`--force`) instabil lintert eredményezne |
| TS 7 aliasként a típusellenőrzéshez + TS 6 a linterhez | Két fordító egy kezdő projektben: felesleges bonyolultság |

## Következmények

- Stabil, támogatott eszközlánc; a TS 7 sebességelőnye most kimarad.
- A felülvizsgálatot a negyedéves karbantartás tartalmazza.

## Felülvizsgálat

Amikor a `typescript-eslint` és az `eslint-config-next` peer-tartománya hivatalosan tartalmazza a 7.x-et.
