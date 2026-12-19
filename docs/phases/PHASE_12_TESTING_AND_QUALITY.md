# PHASE 12 – Testing and Quality (átfogó tesztelés és minőségbiztosítás)

| Mező | Érték |
|---|---|
| Fázis | 12 |
| Státusz | BACKLOG |
| Becsült idő | 15–25 óra |
| Dokumentum állapota | **TERV** – a konkrét hibalista a fázis során keletkezik |
| Backlog | T-12-01 … T-12-10 |
| Kapcsolódó | [10_TESTING_STRATEGY.md](../10_TESTING_STRATEGY.md) · [11_SECURITY.md](../11_SECURITY.md) · NFR-01…14 |

## 1. Fázis célja

Az MVP minőségének bizonyítása élesítés előtt: teljes lefedettségi és E2E-készlet, pénzügyi képletek validálása, akadálymentesség,
teljesítmény, biztonsági review, függőség-audit, kódreview, dokumentáció-konzisztencia, a talált hibák javítása és a CI beállítása.

## 2. Mit fogunk elkészíteni?

- Lefedettségi audit és a hiányzó tesztek pótlása (a [10_TESTING_STRATEGY.md 4. fejezet](../10_TESTING_STRATEGY.md#4-lefedettségi-célok) céljai).
- Teljes E2E-készlet (E2E-01…11) fixture módban.
- Pénzügyi validálás: 10 valós instrumentum mutatóinak összevetése a hivatalos jelentéssel (pl. a SEC 10-K bevétele és EPS-e) – a jegyzőkönyv a `DEVELOPMENT_LOG.md`-ben.
- Akadálymentesség: `@axe-core/playwright` a fő oldalakon + kézi billentyűzetes és képernyőolvasós próba.
- Teljesítmény: Lighthouse (asztali + mobil), szerveroldali időmérés a fő use case-ekre.
- Biztonság: a [11_SECURITY.md 5. fejezet](../11_SECURITY.md#5-biztonsági-ellenőrzőlista-phase-12-security-review) ellenőrzőlistája; biztonsági fejlécek és CSP a `next.config.ts`-ben.
- `npm audit`, `npm outdated` – döntések dokumentálva.
- Kódreview (Claude Code `/code-review` és kézi átnézés) – a talált hibák backlog-feladatként.
- Dokumentáció-konzisztencia szkript (fejezetek, linkek, képletszám) ismételt futtatása.
- GitHub Actions CI (ha a projekt GitHubra kerül).

## 3. Miért van szükség erre?

Pénzügyi döntéstámogató eszköznél a hibás szám vagy a kiszivárgó kulcs komoly kár. A „működik a felületen” nem elég (követelmény 15. pont):
csak a mért és dokumentált minőség fogadható el.

## 4. Előfeltételek

- A Phase 11 DONE (MVP funkcionálisan teljes).

## 5. Szükséges programok és eszközök

| Csomag / eszköz | Verzió | Megjegyzés |
|---|---|---|
| `@axe-core/playwright` | 4.14.1 (2026-12-19) | Akadálymentességi vizsgálat E2E-ben |
| Lighthouse | a Chrome DevTools beépített változata | Teljesítmény, akadálymentesség |
| GitHub Actions | – | Csak ha van GitHub-repository |

## 6. Új fogalmak magyarázata

| Fogalom | Magyarázat |
|---|---|
| **Regresszió** | Egy korábban működő funkció egy változtatás miatt elromlik |
| **CI** (Continuous Integration) | Minden feltöltésnél automatikusan lefutó ellenőrzések |
| **CSP** (Content Security Policy) | A böngészőnek megmondja, honnan tölthet be szkriptet/stílust – XSS elleni védelem |
| **axe** | Automatikus akadálymentességi szabályellenőrző |
| **LCP** | Largest Contentful Paint – mennyi idő alatt jelenik meg a fő tartalom |

## 7. A létrehozandó fájlok listája

| Fájl | Tartalom |
|---|---|
| `e2e/*.spec.ts` (bővítés) | E2E-01…11 |
| `e2e/a11y.spec.ts` | axe-vizsgálat a fő oldalakon |
| `next.config.ts` (módosítás) | Biztonsági fejlécek, CSP |
| `.github/workflows/ci.yml` | lint, typecheck, unit + lefedettség (titkok nélkül) |
| `scripts/check-docs.ps1` | Dokumentáció-konzisztencia ellenőrzése (a Phase 00 parancsainak szkriptváltozata) |
| `docs/project/DEVELOPMENT_LOG.md` (bővítés) | Validálási, akadálymentességi, teljesítmény- és biztonsági jegyzőkönyv |

## 8. A fájlok és mappák pontos helye

`e2e/`, `.github/workflows/`, `scripts/` a projekt gyökerében; a `next.config.ts` a gyökérben.

## 9. Részletes, lépésenkénti útmutató

1. **T-12-01** `npm run test:coverage` → a hiányos modulok listája → tesztek pótlása → a küszöbök teljesülése.
2. **T-12-02** Az E2E-készlet kiegészítése (a [10_TESTING_STRATEGY.md 3.4](../10_TESTING_STRATEGY.md#34-e2e-tesztek-e2espects-playwright) táblázata).
3. **T-12-03** Akadálymentesség: az axe nem talál „serious”/„critical” hibát; kézi próba: Tab-sorrend, fókusz, képernyőolvasó (Windows: Narrátor, `Ctrl + Win + Enter`).
4. **T-12-04** Teljesítmény: Lighthouse a dashboardon, egy részvény- és egy ETF-oldalon; LCP ≤ 2,5 s (NFR-04); a lassú lekérdezések indexelése.
5. **T-12-05** Biztonsági ellenőrzőlista; fejlécek + CSP (először `Content-Security-Policy-Report-Only` módban, majd élesítve).
6. **T-12-06** `npm audit` (kritikus/magas: 0, vagy dokumentált kivétel), `npm outdated` (frissítési terv).
7. **T-12-07** Kódreview: rétegszabályok, nincs pénzügyi számítás a komponensekben, nincs `any`, a hibakezelés teljes.
8. **T-12-08** `scripts/check-docs.ps1` futtatása; az eltérések javítása.
9. **T-12-09** Hibajavítás: minden hibához előbb reprodukáló teszt, csak utána a javítás.
10. **T-12-10** CI beállítása (opcionális), majd commit.

## 10. Minden szükséges terminálparancs

```powershell
npm install --save-dev --save-exact @axe-core/playwright@4.14.1
npm run test:coverage
npm run test:e2e
npx playwright show-report
npm audit
npm outdated
powershell -ExecutionPolicy Bypass -File .\scripts\check-docs.ps1
npm run build
npm run start            # éles módú helyi futtatás a Lighthouse-méréshez (http://localhost:3000)
git add .
git commit -m "test: quality gates, accessibility, security headers and CI"
```

## 11. A terminálparancsok részletes magyarázata

| Parancs | Magyarázat |
|---|---|
| `npm audit` | Ismert sérülékenységeket keres a függőségekben |
| `npm outdated` | Megmutatja az elérhető újabb verziókat (nem telepít) |
| `powershell -ExecutionPolicy Bypass -File …` | Egyetlen helyi szkriptet futtat a végrehajtási szabály megkerülésével, csak erre a futtatásra |
| `npm run start` | Az éles buildet futtatja helyben (a Lighthouse-méréshez ez a reális) |

## 12. A szükséges kód

### 12.1. Biztonsági fejlécek (vázlat – `next.config.ts`)

```ts
import type { NextConfig } from 'next';

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  // A CSP-t előbb Report-Only módban teszteljük; a Supabase URL-jét a connect-src-be fel kell venni.
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: '/(.*)', headers: securityHeaders }];
  },
};

export default nextConfig;
```

### 12.2. Akadálymentességi E2E (vázlat)

```ts
// e2e/a11y.spec.ts
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

for (const path of ['/', '/stocks', '/etfs', '/portfolio', '/settings']) {
  test(`akadálymentesség: ${path}`, async ({ page }) => {
    await page.goto(path);
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious).toEqual([]);
  });
}
```

## 13. A kód részletes, kezdőknek szóló magyarázata

- A **biztonsági fejlécek** a böngészőt utasítják: ne találgassa a fájltípust, ne engedje az oldalt keretbe ágyazni, és ne kérjen kamera- vagy mikrofonhozzáférést.
- A **CSP-t** azért teszteljük először „csak jelentés” módban, mert egy túl szigorú szabály letilthatja az alkalmazás saját szkriptjeit is.
- Az **axe-teszt** minden fő oldalt megvizsgál; a súlyos hibák listájának üresnek kell lennie.

## 14. A komponensek közötti kapcsolat

```text
Unit + komponens (Vitest) ─┐
Integráció (helyi Supabase) ├─► npm run verify / test:coverage ─► CI
E2E + axe (Playwright) ─────┘
Security review · npm audit · Lighthouse · check-docs ─► DEVELOPMENT_LOG.md jegyzőkönyv ─► Phase 13 kapu
```

## 15. A hibakezelés

- Minden talált hiba backlog-feladat (`T-12-09-xx`) prioritással; a `CRITICAL`/`HIGH` hiba blokkolja a Phase 13-at.
- Bukó tesztet kikapcsolni tilos. Ha egy teszt hibás (nem a kód), a javítást indokolni kell.

## 16. Tesztelési útmutató

| Kapu | Feltétel |
|---|---|
| Lefedettség | A [10_TESTING_STRATEGY.md 4. fejezet](../10_TESTING_STRATEGY.md#4-lefedettségi-célok) céljai |
| E2E | E2E-01…11 PASS |
| Akadálymentesség | 0 serious/critical axe-hiba; a kézi próba dokumentálva |
| Teljesítmény | LCP ≤ 2,5 s a mért oldalakon |
| Biztonság | Az ellenőrzőlista minden pontja kipipálva |
| Függőségek | 0 kritikus/magas sérülékenység (vagy dokumentált kivétel) |
| Pénzügyi validálás | 10 instrumentum, az eltérések magyarázva |

## 17. A várt eredmény

Egy dokumentáltan tesztelt, akadálymentes, biztonsági fejlécekkel ellátott MVP, amely készen áll az élesítésre.

## 18. Gyakori hibák és megoldásuk

| Hiba | Megoldás |
|---|---|
| Az axe kontraszthibát jelez a grafikonon | A tooltip/felirat szövegtokent használjon; a sorozatszín csak a jelölőn legyen |
| A CSP letiltja a Next.js szkriptjeit | Nonce-alapú CSP a Next.js dokumentációja szerint, vagy a szabály lazítása indoklással |
| Instabil („flaky”) E2E | Ne fix várakozás (`waitForTimeout`), hanem `expect(...).toBeVisible()` automatikus várakozással |

## 19. Ellenőrzőlista

- [ ] Minden 16. fejezeti kapu teljesül.
- [ ] A jegyzőkönyvek a `DEVELOPMENT_LOG.md`-ben.
- [ ] Nincs nyitott CRITICAL/HIGH hiba.
- [ ] CI (ha van GitHub) zöld.

## 20. Definition of Done

A 19. fejezet teljesül, és minden állítás mögött tényleges futási eredmény áll (PASS / FAIL / NOT RUN megjelöléssel). A `PROJECT_STATUS.md` „Élesítésre kész” állapotot mutat.

## 21. A következő fázis előkészítése

- Hozz létre Vercel-fiókot (Hobby), és ha még nincs, GitHub-fiókot.
- Olvasd el: [12_DEPLOYMENT.md](../12_DEPLOYMENT.md) és [PHASE_13_DEPLOYMENT.md](PHASE_13_DEPLOYMENT.md).
