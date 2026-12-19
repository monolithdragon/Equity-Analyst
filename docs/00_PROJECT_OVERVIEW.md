# 00 – Projektáttekintés

| Mező | Érték |
|---|---|
| Projekt | Equity Analyst |
| Dokumentum verziója | 1.0 (Phase 00) |
| Utolsó frissítés | 2026-12-19 |
| Állapot | Tervezés kész, implementáció még nem kezdődött |

## 1. Mi ez a projekt?

Egy **böngészőben futó, személyes használatú webalkalmazás**, amellyel:

1. **részvényeket** elemezhetsz (alapadatok, eredménykimutatás, mérleg, cash flow, növekedés, profitabilitás, értékeltség, DCF-modell, minőségi elemzés);
2. **ETF-eket** elemezhetsz (alapadatok, összetétel, földrajzi és szektoreloszlás, teljesítmény, költségek, kockázat);
3. **saját portfóliót** kezelhetsz (tranzakciók, átlagos bekerülési ár, realizált/nem realizált nyereség, osztalék, eloszlás, hozam);
4. **AI-alapú értelmezést** kaphatsz a kiszámolt mutatókról. Az AI nem talál ki adatot, és nem számol: a determinisztikus pénzügyi motor eredményeit magyarázza.

Az alapfolyamat: tickert vagy nevet írsz be → kiválasztod a megfelelő tőzsdei jegyzést → az alkalmazás automatikusan lekéri, normalizálja és eltárolja az adatokat → kiszámolja a mutatókat → táblázatokban és grafikonokon megjeleníti → AI-elemzést készít → az instrumentumot hozzáadhatod a portfóliódhoz vagy a figyelőlistádhoz.

## 2. Rögzített alapdöntések

| Téma | Döntés | Hol részletezve |
|---|---|---|
| Felhasználási kör | Személyes használat (egy felhasználó, de többfelhasználós biztonsági modellel: RLS) | [11_SECURITY.md](11_SECURITY.md) |
| Piacok | Globális cél, **lefedettségi szintekkel**: USA (teljes), EU (részleges fundamentumok), többi piac (ár és alapadat, ahol a forrás ad) | [07_DATA_SOURCES.md](07_DATA_SOURCES.md) |
| UCITS ETF holdings | API-ból, ahol elérhető; egyébként a kibocsátó hivatalos fájljának importja (CSV/XLSX) | [07_DATA_SOURCES.md](07_DATA_SOURCES.md) |
| Nyelv | Felület és dokumentáció magyarul; kód angolul | [adr/ADR-0009-hungarian-ui-without-i18n-library.md](adr/ADR-0009-hungarian-ui-without-i18n-library.md) |
| Alapdeviza (feltételezés) | HUF, a beállításokban váltható | [02_PRODUCT_REQUIREMENTS.md](02_PRODUCT_REQUIREMENTS.md) |
| Költségkeret | 0 Ft – csak ingyenes keretek; fizetős szolgáltató később, adapterként | [07_DATA_SOURCES.md](07_DATA_SOURCES.md) |
| Hosting | Vercel Hobby (személyes, nem kereskedelmi) + Supabase Free | [12_DEPLOYMENT.md](12_DEPLOYMENT.md) |

## 3. A dokumentáció felépítése

```text
docs/
├── 00_PROJECT_OVERVIEW.md       ← ez a dokumentum
├── 01_BEGINNER_GUIDE.md         kezdőknek: hogyan kövesd a fejlesztést
├── 02_PRODUCT_REQUIREMENTS.md   mit tud majd az alkalmazás (követelmények ID-val)
├── 03_TECHNOLOGY_STACK.md       milyen eszközökből épül, milyen verzióval, miért
├── 04_SYSTEM_ARCHITECTURE.md    hogyan épül fel belül (rétegek, modulok, adatfolyam)
├── 05_DATABASE_DESIGN.md        adatbázis-táblák, kapcsolatok, jogosultságok (RLS)
├── 06_FINANCIAL_FORMULAS.md     az összes pénzügyi képlet (S-xx, E-xx, P-xx) tesztpéldákkal
├── 07_DATA_SOURCES.md           adatforrások értékelése és kiválasztása
├── 08_AI_ANALYSIS.md            AI-elemzés tervezése, szabályalapú tartalék
├── 09_UI_UX_DESIGN.md           felület, design system, oldalak
├── 10_TESTING_STRATEGY.md       tesztelési stratégia
├── 11_SECURITY.md               biztonság és adatvédelem
├── 12_DEPLOYMENT.md             élesítés és üzemeltetés
├── 13_GLOSSARY.md               fogalomtár (programozási és pénzügyi fogalmak)
├── adr/                         architekturális döntési rekordok (miért döntöttünk így)
├── phases/                      a 14 fejlesztési fázis, egyenként 21 kötelező fejezettel
└── project/                     élő projektállapot: státusz, backlog, kockázatok, napló
```

## 4. Fejlesztési fázisok

| Fázis | Cél | Dokumentum |
|---|---|---|
| 00 | Tervezés, specifikáció, dokumentáció | [phases/PHASE_00_PROJECT_PLANNING.md](phases/PHASE_00_PROJECT_PLANNING.md) |
| 01 | Fejlesztőkörnyezet és üres Next.js projekt | [phases/PHASE_01_ENVIRONMENT_SETUP.md](phases/PHASE_01_ENVIRONMENT_SETUP.md) |
| 02 | Next.js alapok: mappastruktúra, layout, routing, hibaoldalak, tesztkeret | [phases/PHASE_02_NEXTJS_FOUNDATION.md](phases/PHASE_02_NEXTJS_FOUNDATION.md) |
| 03 | Design system, sötét/világos mód, alapkomponensek | [phases/PHASE_03_UI_UX_FOUNDATION.md](phases/PHASE_03_UI_UX_FOUNDATION.md) |
| 04 | Rétegzett architektúra, domain-típusok, Supabase, Auth, RLS | [phases/PHASE_04_CORE_ARCHITECTURE.md](phases/PHASE_04_CORE_ARCHITECTURE.md) |
| 05 | Pénzügyi képletek, DCF-motor, portfólióképletek, unit tesztek | [phases/PHASE_05_FINANCIAL_CALCULATIONS.md](phases/PHASE_05_FINANCIAL_CALCULATIONS.md) |
| 06 | Adatforrás-adapterek, keresés, cache, rate limit, fallback | [phases/PHASE_06_DATA_PROVIDER_INTEGRATION.md](phases/PHASE_06_DATA_PROVIDER_INTEGRATION.md) |
| 07 | Részvényelemző oldalak | [phases/PHASE_07_STOCK_ANALYSIS.md](phases/PHASE_07_STOCK_ANALYSIS.md) |
| 08 | DCF-értékelés, szenzitivitás, szcenáriók | [phases/PHASE_08_VALUATION_DCF.md](phases/PHASE_08_VALUATION_DCF.md) |
| 09 | ETF-elemzés, holdings-import, összehasonlítás | [phases/PHASE_09_ETF_ANALYSIS.md](phases/PHASE_09_ETF_ANALYSIS.md) |
| 10 | AI-elemzés és szabályalapú tartalék | [phases/PHASE_10_AI_ANALYSIS.md](phases/PHASE_10_AI_ANALYSIS.md) |
| 11 | Portfóliókezelés, figyelőlista, valós adatos dashboard | [phases/PHASE_11_PORTFOLIO_MANAGEMENT.md](phases/PHASE_11_PORTFOLIO_MANAGEMENT.md) |
| 12 | Átfogó tesztelés és minőségbiztosítás | [phases/PHASE_12_TESTING_AND_QUALITY.md](phases/PHASE_12_TESTING_AND_QUALITY.md) |
| 13 | Élesítés és üzemeltetés | [phases/PHASE_13_DEPLOYMENT.md](phases/PHASE_13_DEPLOYMENT.md) |

**Szabály:** egyszerre csak egy fázison dolgozunk. Minden fázis végén fáziszáró összefoglaló következik, majd megállunk és várunk a következő utasításra.

## 5. Az MVP határa

Az **MVP** (Minimum Viable Product, az első teljes értékű, használható verzió) a Phase 01–11 eredménye:
keresés → részvényelemzés (USA teljes, EU részleges fundamentumok) → DCF → ETF-elemzés (holdings-importtal) →
AI-elemzés (szabályalapú tartalékkal) → portfólió és figyelőlista → valós adatokra épülő dashboard.
A Phase 12–13 a minőségbiztosítás és az élesítés. Az MVP-n kívüli elemek listája: [02_PRODUCT_REQUIREMENTS.md](02_PRODUCT_REQUIREMENTS.md#8-mvp-post-mvp-és-hatókörön-kívüli-elemek).

## 6. Legfontosabb kockázatok (röviden)

1. Az ingyenes API-keretek szűkek, és a feltételeik változhatnak.
2. A globális fundamentumok ingyenes forrásból egyenetlenek; főleg az Európán és az USA-n kívüli piacokon.
3. A UCITS ETF-ek összetételéhez nincs ingyenes API, ezért fájlimportra van szükség.
4. A pénzügyi képletek hibái félrevezető eredményt adhatnak. Védekezés: előre kiszámolt unit tesztek.
5. Az AI kitalálhat adatot. Védekezés: csak kiszámolt adatot kap, a kimenete validált, és van szabályalapú tartalék.

A teljes lista: [project/RISK_REGISTER.md](project/RISK_REGISTER.md).

## 7. Jogi és szakmai figyelmeztetés

Az alkalmazás **döntéstámogató elemzést** ad, **nem személyre szabott pénzügyi tanácsadás**. A múltbeli hozam nem garancia
a jövőbeli hozamra. Az ingyenes adatforrások késleltetettek vagy hiányosak lehetnek; minden adatnál fel van tüntetve a forrás,
a dátum és az adatminőség.
