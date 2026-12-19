# 09 – UI/UX tervezés

| Mező | Érték |
|---|---|
| Dokumentum verziója | 1.0 |
| Utolsó frissítés | 2026-12-19 |
| Megvalósítás | Phase 02 (váz), Phase 03 (design system), Phase 07–11 (oldalak) |
| Nyelv | Magyar felület; URL-útvonalak angolul ([ADR-0009](adr/ADR-0009-hungarian-ui-without-i18n-library.md)) |

## 1. Tervezési elvek

1. **Professzionális FinTech dashboard**: letisztult vizuális hierarchia, sok adat logikus csoportosítással, zsúfoltság nélkül.
2. **Inspiráció:** Apple Human Interface Guidelines (tisztaság, mélység helyett rend), Material Design 3 (állapotok, rétegek, komponens-viselkedés).
3. **Az adat őszinte:** minden számnál látható a forrás, a dátum és az állapot (tényleges / becsült / hiányzó / nem értelmezhető).
4. **A szín soha nem az egyetlen jelentéshordozó:** előjel, ikon és szöveg kíséri.
5. **Asztali gép az elsődleges**, de 360 px-től minden használható.
6. **Sötét és világos mód** egyenrangú; a sötét mód **saját, kiválasztott színlépcsőket** kap, nem automatikus invertálást.

## 2. Design tokenek

A tokenek CSS-változókként élnek a `src/app/globals.css` fájlban (Tailwind v4 `@theme` + shadcn/ui változók); a sötét mód a `.dark` osztályra vált (`next-themes`, `attribute="class"`).

### 2.1. Felületi színek (UI)

| Szerep | Világos | Sötét | Használat |
|---|---|---|---|
| Oldal háttere (page plane) | `#f9f9f9` | `#0b0b0b` | `<body>` |
| Kártya / grafikonfelület | `#ffffff` | `#191919` | Card, chart surface |
| Elsődleges szöveg | `#191919` | `#efefef` | Címek, értékek |
| Másodlagos szöveg | `#666666` | `#9c9c9c` | Címkék, tengelyek, jelmagyarázat, forrásjelvény |
| Hajszálvonal (rács, elválasztó) | `#e7e7e7` | `#303030` | Táblázatsorok, grafikonrács |
| Alapvonal / tengely | `#c2c2c2` | `#474747` | Grafikon nullvonala |
| Keret | `rgba(11,11,11,0.10)` | `rgba(255,255,255,0.10)` | Kártyakeret |
| Fókuszgyűrű | `#257de0` | `#338ced` | Billentyűzetes fókusz (2 px, 2 px eltolással) |

### 2.2. Állapotszínek (fixek, nem témázhatók – mindig ikon + szöveg kíséri)

| Szerep | Szín | Jelentés az alkalmazásban | Ikon |
|---|---|---|---|
| good | `#0aac23` | Friss adat, sikeres művelet | pipa |
| warning | `#fbb315` | Elavult adat, becslés, részleges lefedettség | háromszög |
| serious | `#f18a59` | Kvóta közel a kimerüléshez, hiányos kritikus adat | felkiáltójel |
| critical | `#dc3c3d` | Hiba, érvénytelen modell (pl. r ≤ g) | kör × |

### 2.3. Nyereség/veszteség jelölése

| Helyzet | Megoldás |
|---|---|
| Szöveges változás (táblázat, KPI) | Előjel (`+` / `−`) **és** nyíl ikon (▲/▼) **és** szövegszín: nyereség `#006c10` (sötét: `#53c556`), veszteség `#c62828` (sötét: `#eb6263`); a 0 semleges szürke. A veszteségszínt a szövegkontraszt miatt választottuk: a `#dc3c3d` fehér felületen csak 4,41:1 lenne (a cél ≥ 4,5:1). WCAG-képlettel számolva (2026-12-19): `#c62828`/fehér 5,62:1, `#eb6263`/`#191919` 5,41:1, `#006c10`/fehér 6,66:1, `#53c556`/`#191919` 7,94:1, `#666666`/fehér 5,74:1, `#9c9c9c`/`#191919` 6,40:1 |
| Előjeles adat grafikonon (hozam-hőtérkép, szcenárió-tornádó, szenzitivitási tábla) | **Divergáló skála: kék (pozitív) ↔ piros (negatív)**, szürke középpont (`#efefef` / `#383838`). A zöld–piros párt szándékosan kerüljük a grafikonokon, mert színtévesztők számára nehezen megkülönböztethető |
| Drawdown-grafikon | Egyetlen sorozat, a divergáló skála piros végével, a 0 alapvonal alatt |

### 2.4. Grafikon-színpaletta (validált referencia-paletta)

A paletta a `dataviz` irányelv validált referencia-példánya. Megfelel a színtévesztési (CVD) és a kontrasztkapuknak: a szomszédos sorozatpárok legrosszabb CVD ΔE értéke 11,8 (világos) / 10,1 (sötét), a cél ≥ 8.
**A sorrend kötött**, mert ez adja a színtévesztés-biztonságot. A színek nem ciklikusan ismétlődnek, és az entitáshoz tartoznak, nem a rangsorhoz: egy szűrő nem színezheti át a megmaradó sorozatokat.

| Hely | Szín | Világos | Sötét |
|---|---|---|---|
| 1 | kék | `#257de0` | `#338ced` |
| 2 | narancs | `#f47230` | `#e76624` |
| 3 | akvamarin | `#00b894` | `#00a888` |
| 4 | sárga | `#f2a600` | `#d28e05` |
| 5 | magenta | `#ee7fac` | `#e24d8b` |
| 6 | zöld | `#008a17` | `#0aac23` |
| 7 | ibolya | `#6a4ce2` | `#9887ef` |
| 8 | piros | `#ec4647` | `#eb6263` |

- **Sorozatszám-létra:** 1–3 sorozat: közvetlen címke; 4: a közvetlen címke kötelező; 5–6: jelmagyarázat vagy kis többszörösök; 7–8 a plafon. Ennél több sorozat esetén a maradék „Egyéb” kategóriába kerül. **9. szín generálása tilos.**
- Szóródási / buborék / térkép típusú grafikonon legfeljebb **3** kategória.
- Világos módban a narancs, akvamarin, sárga és magenta 3:1 alatti kontrasztú a fehér felületen. Ezeknél kötelező a látható közvetlen címke vagy a táblázat nézet.
- **Szekvenciális skála** (nagyság, pl. hőtérkép): egyszínű kék, `#cce3fd` (100) → `#0e3d7e` (700). Sorrendi (ordinális) használatnál világos módban legalább a 250-es (`#84b9f3`), sötét módban legfeljebb a 600-as (`#1757ac`) lépcső.
- **Ha a palettát bármikor módosítjuk**, újra kell validálni a CVD-, a normál látás szerinti és a kontrasztkapukra, mindkét módban.

### 2.5. Tipográfia

| Elem | Méret / vastagság | Megjegyzés |
|---|---|---|
| Betűcsalád | `system-ui, -apple-system, "Segoe UI", sans-serif` | Nincs letöltendő webfont: gyors, és Windowson natív (Segoe UI) |
| Hero szám (portfólióérték) | 48 px / 600 | Arányos számjegyek |
| Oldalcím (H1) | 28 px / 600 | |
| Szekciócím (H2) | 20 px / 600 | |
| Kártyacím | 14 px / 500, másodlagos szín | |
| KPI-érték | 24 px / 600 | |
| Törzsszöveg | 14 px / 400 | |
| Táblázat | 13–14 px, **`font-variant-numeric: tabular-nums`** | Az oszlopba rendezett számok így pontosan egymás alá kerülnek |
| Tengelyfelirat | 12 px, másodlagos szín, `tabular-nums` | |

### 2.6. Térköz, sarkok, árnyék, töréspontok

- **Térköz:** 4 px-es rács (Tailwind alapértelmezés): 4 · 8 · 12 · 16 · 24 · 32 · 48.
- **Sarkok:** kártya 12 px, gomb/beviteli mező 8 px, jelvény 6 px; grafikon-oszlopvég 4 px.
- **Árnyék:** minimális; a rétegeket a háttérszín és a keret választja el.
- **Töréspontok:** `sm` 640 · `md` 768 · `lg` 1024 · `xl` 1280 · `2xl` 1536 px. A tartalom maximális szélessége 1440 px.

## 3. Navigáció és oldalszerkezet

### 3.1. AppShell

```text
┌──────────────┬────────────────────────────────────────────────────────────┐
│ ◆ Stock&ETF  │  [🔍 Keresés ticker vagy név… (Ctrl+K)]      ☀/☾   Felhasználó │
│              ├────────────────────────────────────────────────────────────┤
│ Áttekintés   │                                                            │
│ Részvények   │                    Oldal tartalma                          │
│ ETF-ek       │                 (max. 1440 px széles)                      │
│ Portfólió    │                                                            │
│ Figyelőlista │                                                            │
│ Összehasonlítás                                                           │
│ Beállítások  │                                                            │
└──────────────┴────────────────────────────────────────────────────────────┘
```

- Oldalsáv: 240 px, összecsukható ikonsávra (64 px); `lg` alatt kihúzható menü (shadcn `Sheet`).
- Felső sáv: globális kereső (`Ctrl+K` / `⌘K`), témaváltó, felhasználói menü (kijelentkezés).

### 3.2. Főmenü

| Felirat | Útvonal | Fázis |
|---|---|---|
| Áttekintés | `/` | 02 (váz) → 11 (valós adat) |
| Részvények | `/stocks` | 07 |
| ETF-ek | `/etfs` | 09 |
| Portfólió | `/portfolio` | 11 |
| Figyelőlista | `/watchlist` | 11 |
| Összehasonlítás | `/compare` | 09 |
| Beállítások | `/settings` | 03 → 06 → 11 |

## 4. Oldalak

### 4.1. Áttekintés (Dashboard)

- **Hero:** teljes portfólióérték (alapdeviza) + napi változás (összeg és %, előjellel és ikonnal).
- **KPI-sor (stat tile-ok):** Teljes hozam (TWR) · Realizált nyereség · Nem realizált nyereség · Osztalékbevétel (12 hónap) · Részvény/ETF arány. Minden csempe: érték + változás + opcionális mini-trendvonal.
- **Legjobban / legrosszabbul teljesítő pozíciók:** két rövid tábla (5–5 sor).
- **Figyelmeztetések:** elavult adat, koncentráció > 20%, kvóta, hiányzó holdings – állapotszínnel, ikonnal és szöveggel.
- **Figyelőlista** (rövid), **Legutóbb elemzett** instrumentumok.
- **Piaci áttekintés:** fő piacok ETF-proxyval (pl. világ-, USA-, Európa-ETF), „ETF-proxy” jelöléssel, mert ingyenes indexadat nem áll rendelkezésre.
- A Phase 02–10 között a dashboard **DEMO** adatot mutat jól látható „DEMO” jelvénnyel.

### 4.2. Részvény oldal (`/stocks/[instrumentId]/…`)

**Fejléc:** név, ticker, tőzsde (MIC), pénznem, aktuális ár, napi változás, lefedettségi szint jelvénye, adatfrissesség („Napvégi adat · 2026. 12. 18.”), gombok: *Frissítés*, *Portfólióhoz*, *Figyelőlistára*.

| Fül | Útvonal | Fő tartalom | Grafikonforma |
|---|---|---|---|
| Áttekintés | `/` | Alapadatok kártyarácsban, árfolyamgrafikon | Vonal, időszakválasztóval |
| Pénzügyi kimutatások | `/financials` | Income Statement táblázat (évek oszlopokban), éves/negyedéves/TTM váltó | Csoportosított oszlop (≤ 3 sor: Revenue, Gross Profit, Net Income) |
| Növekedés | `/growth` | Revenue/NI/EPS Growth, Operating Leverage sorozat | Oszlop (előjeles: divergáló) |
| Profitabilitás | `/profitability` | ROIC, ROE, ROA, margin-trendek | Többvonalas (≤ 3, közvetlen címkével) |
| Mérleg | `/balance-sheet` | Eszközök, kötelezettségek, adósság, nettó adósság | Halmozott oszlop (≤ 4 elem) |
| Cash flow | `/cash-flow` | OCF, CapEx, FCF, FCF-variánsok, FCF Yield | Oszlop |
| Értékeltség | `/valuation` | P/E, Forward P/E, P/FCF, P/S, P/B, EV/EBITDA, PEG, osztalékhozam | Táblázat + előzmény-vonal |
| DCF | `/dcf` | Feltételezések űrlapja, eredmények, szenzitivitási tábla, szcenáriók | Hőtérkép-tábla (divergáló, a középpont az aktuális ár), tornádó |
| Minőségi elemzés | `/quality` | 12 szempont kártyákon, indoklással | – |
| AI-elemzés | `/ai` | Lásd [08_AI_ANALYSIS.md](08_AI_ANALYSIS.md#10-megjelenítés-ai-analysis-fül) | – |

### 4.3. ETF oldal (`/etfs/[instrumentId]/…`)

| Fül | Útvonal | Fő tartalom | Grafikonforma |
|---|---|---|---|
| Áttekintés | `/` | Alapadatok (TER, ACC/DIST, domicílium, replikáció, benchmark…) | Árfolyamvonal |
| Teljesítmény | `/performance` | Időszaki hozamok tábla, CAGR, TD, TE | Indexált vonal (közös 100-as bázis) ETF vs. benchmark – **soha nem kettős tengely** |
| Összetétel | `/holdings` | Top 10, teljes lista (kereshető tábla), forrás és dátum, import gomb | Rangsorolt vízszintes oszlop |
| Allokáció | `/allocation` | Eszközosztály, méret, stílus | Rangsorolt vízszintes oszlop; ≤ 6 rész → magas szegmentált sáv |
| Földrajzi megoszlás | `/geography` | Ország- és régiósúlyok | Rangsorolt vízszintes oszlop (nem kördiagram) |
| Szektorok | `/sectors` | Szektorsúlyok | Rangsorolt vízszintes oszlop |
| Kockázat | `/risk` | Volatilitás, Max Drawdown, drawdown-idősor | Terület 0 alatt |
| Költségek | `/costs` | TER, éves költség, hosszú távú TER-hatás kalkulátor | Két vonal (bruttó vs. nettó) |
| Osztalékok | `/dividends` | Kifizetések (DIST) vagy ACC-magyarázat | Oszlop |
| AI-elemzés | `/ai` | | |

### 4.4. Portfólió, figyelőlista, összehasonlítás, beállítások

- **Portfólió:** pozíciótábla (mennyiség, átlagár, árfolyam, érték alapdevizában, nem realizált nyereség, súly); grafikonok: érték (vonal), teljesítmény vs. benchmark (indexált vonal), eszköz/ország/szektor/deviza eloszlás (rangsorolt oszlop), egyedi teljesítmény (rangsorolt divergáló oszlop), drawdown (terület). Időszakszűrő a grafikonok felett egy sorban.
- **Tranzakciók:** szűrhető tábla, „Új tranzakció” párbeszédablak (React Hook Form + Zod), CSV-export.
- **Figyelőlista:** tábla ár/napi változás/52 hetes sáv oszlopokkal.
- **Összehasonlítás:** 2–4 instrumentum oszlopokban, kulcsmutatók sorokban; a legjobb érték kiemelése félkövér betűvel (nem csak színnel).
- **Beállítások:** alapdeviza, téma, bekerülési ár módszere (átlag/FIFO), AI-adatküldési engedélyek, adatforrások állapota és kvótái.

## 5. Adatmegjelenítési szabályok

| Helyzet | Megjelenítés |
|---|---|
| Szám a táblázatban | Jobbra igazítva, `tabular-nums`, egységes tizedesjegy oszloponként |
| Mértékegység | Oszlopfejlécben (pl. „Revenue (millió USD)”) vagy az érték mellett |
| Hiányzó adat | `—` + súgó: „Nincs adat (forrás: …)”; **nem 0** |
| Nem értelmezhető | „N/É” + súgó az okkal (pl. „Negatív EPS mellett a P/E nem értelmezhető”) |
| Becsült adat | „Becslés” jelvény (warning szín + ikon) |
| Származtatott adat | „Számított” jelvény + képlet-ID |
| Felhasználói adat | „Saját adat” jelvény + forrás-URL |
| DEMO / MOCK | Feltűnő jelvény a kártya fejlécében: „DEMO – nem valós adat” |
| Forrás | `ProvenanceBadge`: szolgáltató neve + dátum; kattintásra részletek (lekérés ideje, időszak, minőségi szint, hivatkozás) |
| Képlet | ⓘ ikon minden mutatónál → popover: név, leírás, képlet, bemenetek a tényleges értékekkel |
| Devizaátváltás | Átváltott érték, alatta kis betűvel: „Eredeti: 1 234,56 USD · árfolyam 360,50 (ECB, 2026. 12. 18.)” |

### 5.1. Magyar formátumok (`src/lib/format/`, `Intl` API, `hu-HU`)

| Típus | Példa bemenet | Megjelenítés |
|---|---|---|
| Szám | `1234567.891` | `1 234 567,89` |
| Pénz (HUF) | `1234567` | `1 234 567 Ft` |
| Pénz (USD) | `1234.5` | `1 234,50 USD` |
| Százalék | `0.1234` | `12,34%` |
| Előjeles százalék | `-0.052` | `−5,20%` (valódi mínuszjel, U+2212) |
| Rövidített nagy szám | `1234567890` | `1,23 Mrd` (ezer → `e`, millió → `M`, milliárd → `Mrd`, ezer milliárd → `e Mrd`) |
| Szorzó | `18.333` | `18,3×` |
| Dátum | `2026-12-19` | `2026. 12. 19.` |
| Időbélyeg | `2026-12-19T15:04:00Z` | `2026. 12. 19. 16:04` (helyi idő) |

## 6. Grafikonszabályok

1. **Forma a feladat szerint:** egyetlen aktuális érték → stat tile, nem grafikon. Időbeli trend → vonal. Rész-egész → rangsorolt vízszintes oszlop vagy szegmentált sáv (**kör- és fánkdiagram nincs**). Előjeles eltérés → divergáló oszlop.
2. **Egy tengely:** kettős y-tengely tilos. Eltérő skálájú mértékekhez két grafikon kell, vagy közös 100-as bázisra indexált sor.
3. **Jelek:** 2 px vonal; ≥ 8 px jelölő; 4 px lekerekített oszlopvég az alapvonalnál; 2 px felületszínű rés a kitöltések között.
4. **Közvetlen címkék szelektíven:** sorozatvégeken, kiemelt pontokon; számot nem írunk minden pontra.
5. **Rács és tengely háttérben:** hajszálvonal-rács, másodlagos színű feliratok.
6. **Szöveg színe mindig szövegtoken**, soha nem a sorozat színe; a sorozat színe csak a jel mellett jelenik meg.
7. **Jelmagyarázat** ≥ 2 sorozatnál; ≤ 4 sorozatnál közvetlen címkével is.
8. **Hover-réteg alapból:** vonal/területnél szálkereszt + tooltip, oszlopnál/cellánál elemenkénti tooltip; a találati terület nagyobb a jelnél. A tooltip tartalma: dátum/kategória, érték mértékegységgel, forrás.
9. **Szűrők egy sorban a grafikon felett** (időszak: 1H · 3H · 6H · YTD · 1É · 3É · 5É · 10É · Max; csak azok aktívak, amelyekhez van adat).
10. **Táblázat nézet** minden grafikonhoz („Táblázat” kapcsoló) – ez egyben akadálymentesítési alternatíva.
11. **Textúra** (45°/135° vonalkázás) csak akadálymentességi beállításnál, nyomtatásnál vagy `forced-colors` módban.
12. **Ellenőrzés:** minden grafikont mindkét módban meg kell nézni (képernyőkép), a címkék ütközését, a túlcsordulást és a geometriát vizsgálva.

## 7. Komponensek

| Kategória | Komponensek |
|---|---|
| shadcn/ui alap | Button, Card, Badge, Input, Label, Select, Tabs, Table, Tooltip, Popover, Dialog, Sheet, DropdownMenu, Separator, Skeleton, Command (kereső), Form, Sonner (értesítés), Toggle Group |
| Elrendezés | `AppShell`, `Sidebar`, `Topbar`, `MobileNav`, `PageHeader`, `ThemeToggle` |
| Adatmegjelenítés | `MetricCard`, `StatTile`, `HeroFigure`, `DataTable`, `ValueWithStatus`, `MissingValue`, `ProvenanceBadge`, `FormulaInfo`, `DeltaValue`, `CoverageTierBadge` |
| Grafikon | `ChartContainer` (címsor + szűrősor + táblázat nézet + jelmagyarázat), `PriceLineChart`, `RankedBarChart`, `SegmentedBar`, `DivergingBarChart`, `HeatmapTable` |
| Visszajelzés | `EmptyState`, `ErrorState`, `LoadingSkeleton`, `DemoBadge`, `StaleDataBanner` |

## 8. Állapotok

| Állapot | Minta |
|---|---|
| Betöltés | Skeleton a végleges elrendezés formájában (nincs elugrás) |
| Üres | Ikon + magyarázat + teendő (pl. „Még nincs tranzakció. [Új tranzakció]”) |
| Hiba | `ErrorState`: mi történt, mit tehetsz (Újrapróbálás), technikai részletek összecsukva |
| Részleges adat | Kártyaszintű figyelmeztetés; az oldal többi része működik |
| Elavult adat | `StaleDataBanner` a fejlécben: „Az adat 3 napos – kvóta kimerült, utolsó sikeres frissítés: …” |

## 9. Akadálymentesség (cél: WCAG 2.2 AA)

- Szövegkontraszt ≥ 4,5:1 (nagy szöveg ≥ 3:1); a nem szöveges jelek kontrasztja ≥ 3:1, vagy kiegészítő címke.
- Teljes billentyűzetes kezelhetőség; látható fókuszgyűrű; logikus tab-sorrend; „Ugrás a tartalomra” link.
- Szemantikus HTML (`<table>`, `<th scope>`, `<nav>`, `<main>`); a grafikonoknak szöveges összefoglalója (`aria-label`) és táblázat nézete van.
- `prefers-reduced-motion`: animáció nélkül.
- A szín mellett mindig ikon/előjel/szöveg.
- `lang="hu"` a gyökérelemen.

## 10. Reszponzivitás

| Szélesség | Viselkedés |
|---|---|
| ≥ 1280 px | Teljes oldalsáv, 3–4 oszlopos kártyarács |
| 1024–1279 px | Összecsukható oldalsáv, 2–3 oszlop |
| 768–1023 px | Kihúzható menü, 2 oszlop, a fülek vízszintesen görgethetők |
| < 768 px | 1 oszlop; a táblák vízszintesen görgethetők rögzített első oszloppal; a grafikonok teljes szélességűek |
