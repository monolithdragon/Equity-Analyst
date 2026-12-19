# ADR-0011: ESLint 9.39.5 rögzítése és a Tailwind CSS Turbopack-loadere

- **Státusz:** Elfogadva
- **Dátum:** 2026-12-19
- **Döntéshozó:** Claude Code (Phase 01 végrehajtása közben), a felhasználó fáziszáró jóváhagyásával
- **Kapcsolódó:** [03_TECHNOLOGY_STACK.md](../03_TECHNOLOGY_STACK.md), [PHASE_01_ENVIRONMENT_SETUP.md](../phases/PHASE_01_ENVIRONMENT_SETUP.md), [ADR-0003](ADR-0003-typescript-6-pin.md), T-01-05

## Kontextus

- Tény (2026-12-19): a `create-next-app@16.5.3` sablonja `eslint: ^10`-et ír a `package.json`-ba; az npm `latest` címkéje `eslint@10.17.0`.
- Tény (`npm ls`): az `eslint-config-next@16.5.3` által behúzott pluginok – `eslint-plugin-import@2.32.0`, `eslint-plugin-jsx-a11y@6.10.2`,
  `eslint-plugin-react@7.37.5` (mindhárom a legfrissebb kiadás) – peer-tartománya legfeljebb `^9`. ESLint 10-zel az `npm ls` `invalid` hibát ad (`ELSPROBLEMS`).
- Tény: az `eslint-config-next@16.5.3` peer-függősége `eslint: >=9.0.0`.
- Tény: a `create-next-app@16.5.3` a Tailwind CSS-t már nem PostCSS-sel (`@tailwindcss/postcss` + `postcss.config.mjs`), hanem a
  `next.config.ts` `turbopack.rules` beállításában a `@tailwindcss/turbopack` loaderrel köti be. A Phase 00 dokumentumai még a PostCSS-es megoldást írták le.

## Döntés

1. Az `eslint` fejlesztői függőség **pontosan 9.39.5** (a 9.x ág legfrissebb kiadása) verzión rögzül.
2. A Tailwind CSS bekötése a generátor alapértelmezése marad: `@tailwindcss/turbopack@4.3.5`, `postcss.config.mjs` nélkül.

## Megfontolt alternatívák

| Alternatíva | Előny | Hátrány | Miért nem? |
|---|---|---|---|
| ESLint 10.17.0 (a terv szerint) | Legújabb főverzió | A Next.js-pluginok hivatalosan nem támogatják; `npm ls` hibát ad | Nem teljesíti a T-01-05 elfogadási feltételét; kiszámíthatatlan linter |
| `--legacy-peer-deps` / `--force` | – | Elrejti a valós inkompatibilitást | A Phase 01 15. fejezete tiltja |
| `@tailwindcss/postcss` + `postcss.config.mjs` (a terv szerint) | Bevált, bundler-független | Eltér a hivatalos 16.5.3-as sablontól, plusz konfigurációs fájl | A generátor maga a támogatott út; kevesebb fájl |

## Következmények

- Pozitív: hibamentes függőségi fa; a Next.js hivatalos sablonjával egyező Tailwind-bekötés.
- Negatív / kockázat: az ESLint 10 újdonságai kimaradnak. A Tailwind a Turbopackhez kötött – Webpackre/Rspackre váltásnál újra kell gondolni.
- Teendő: a `docs/03_TECHNOLOGY_STACK.md` és a `docs/04_SYSTEM_ARCHITECTURE.md` frissítve.

## Felülvizsgálat

Amikor az `eslint-plugin-import`, `eslint-plugin-jsx-a11y` és `eslint-plugin-react` peer-tartománya hivatalosan tartalmazza az ESLint 10-et
(negyedéves karbantartás), illetve bundler-váltás esetén.
