# 02 – Termékkövetelmények (Product Requirements)

| Mező | Érték |
|---|---|
| Dokumentum verziója | 1.0 |
| Utolsó frissítés | 2026-12-19 |
| Forrás | A felhasználó projektleírása és a Phase 00 során rögzített döntések |

**Jelölések:** `FR` = funkcionális követelmény (mit tud a rendszer) · `NFR` = nem funkcionális követelmény (milyen minőségben) ·
Prioritás: `MUST` (MVP-ben kötelező) · `SHOULD` (MVP-ben erősen javasolt) · `COULD` (post-MVP) ·
**AC** = elfogadási kritérium (Acceptance Criteria): ellenőrizhető feltétel, amely alapján egy követelmény teljesítettnek tekinthető.

---

## 1. Termékvízió

> Egy professzionális színvonalú, személyes részvény- és ETF-elemző, amely egy ticker megadása után automatikusan összegyűjti
> az elérhető pénzügyi adatokat, determinisztikusan és visszakövethetően kiszámolja a fontos mutatókat, ezeket AI-val
> érthetően értelmezi, és összeköti a felhasználó saját portfóliójával. Mindez úgy, hogy **sosem mutat hamis pontosságot**:
> minden adatnak látszik a forrása, a dátuma és a minősége.

## 2. Célfelhasználó és használati környezet

| Szempont | Leírás |
|---|---|
| Felhasználó | Egyetlen magánbefektető (a fejlesztő maga), aki részvényekbe és ETF-ekbe (főleg UCITS ETF-ekbe) fektet |
| Tudásszint | Pénzügyi alapfogalmakat ismer, szakmélységű elemzést szeretne; a felület magyar |
| Eszköz | Elsősorban asztali böngésző (Windows/macOS/Linux, Chrome/Edge/Firefox/Safari aktuális verziói); tablet és mobil másodlagos |
| Használat | Néhány elemzés naponta, portfólió-áttekintés naponta/hetente |
| Alapdeviza | HUF (feltételezés, a beállításokban váltható) |

## 3. Fő felhasználói folyamatok (user story-k)

| ID | Felhasználói történet |
|---|---|
| US-01 | Felhasználóként be szeretnék írni egy tickert vagy cégnevet, hogy megtaláljam a megfelelő részvényt vagy ETF-et, a tőzsdével és a pénznemmel együtt. |
| US-02 | Felhasználóként ki szeretném választani a megfelelő tőzsdei jegyzést, hogy az adatok automatikusan letöltődjenek és elemzésre kerüljenek. |
| US-03 | Felhasználóként egy részvény teljes fundamentális képét szeretném látni (kimutatások, mutatók, trendek), hogy megítélhessem a vállalat minőségét. |
| US-04 | Felhasználóként a saját feltételezéseimmel szeretnék DCF-modellt futtatni, szenzitivitási táblával és szcenáriókkal, hogy lássam a belső érték bizonytalanságát. |
| US-05 | Felhasználóként egy ETF összetételét, költségeit, kockázatát és teljesítményét szeretném látni, hogy összehasonlíthassam más ETF-ekkel. |
| US-06 | Felhasználóként fel szeretném tölteni egy UCITS ETF kibocsátójától letöltött holdings-fájlt, ha nincs rá API-adat. |
| US-07 | Felhasználóként AI-elemzést szeretnék a kiszámolt mutatókról, amely elválasztja a tényeket a feltételezésektől, és jelzi a hiányzó adatokat. |
| US-08 | Felhasználóként rögzíteni szeretném a vételeimet, eladásaimat, osztalékaimat és díjaimat, hogy lássam a portfólióm valós hozamát. |
| US-09 | Felhasználóként a portfólióm eloszlását (eszköztípus, ország, szektor, deviza) és kockázatát szeretném látni. |
| US-10 | Felhasználóként a dashboardon szeretném egy pillantással látni a portfólió értékét, változását, a legjobb/legrosszabb pozíciókat és a figyelmeztetéseket. |
| US-11 | Felhasználóként figyelőlistára szeretnék tenni instrumentumokat. |
| US-12 | Felhasználóként instrumentumokat szeretnék egymás mellett összehasonlítani. |

## 4. Funkcionális követelmények

### 4.1. Hitelesítés és beállítások (AUTH, SET)

| ID | Követelmény | Prioritás | Fázis |
|---|---|---|---|
| FR-AUTH-01 | E-mail + jelszó alapú bejelentkezés (Supabase Auth). | MUST | 04 |
| FR-AUTH-02 | Bejelentkezés nélkül csak a bejelentkezési oldal érhető el. | MUST | 04 |
| FR-AUTH-03 | Nyilvános regisztráció kikapcsolható (személyes használat). | MUST | 04, 13 |
| FR-SET-01 | Megjelenítési alapdeviza választása (alapértelmezés: HUF). | MUST | 11 |
| FR-SET-02 | Sötét / világos / rendszer szerinti téma. | MUST | 03 |
| FR-SET-03 | Az adatforrások állapotának megtekintése (elérhető, kvóta, utolsó hiba). | SHOULD | 06 |

**AC (FR-AUTH-02):** kijelentkezett állapotban a `/portfolio` megnyitása átirányít a `/login` oldalra; az E2E teszt ezt ellenőrzi.

### 4.2. Instrumentumkeresés (SRCH)

| ID | Követelmény | Prioritás | Fázis |
|---|---|---|---|
| FR-SRCH-01 | Keresés ticker vagy vállalatnév alapján; legalább 1 karaktertől, késleltetett (debounce) lekérdezéssel. | MUST | 06 |
| FR-SRCH-02 | A találatok mutatják: név, ticker, tőzsde (MIC és név), kereskedési pénznem, típus (részvény/ETF), ISIN (ha elérhető). | MUST | 06 |
| FR-SRCH-03 | Azonos ticker több tőzsdén külön találatként jelenik meg. | MUST | 06 |
| FR-SRCH-04 | A pénznemet az adatforrás metaadatából vesszük, **nem** a tickerből következtetünk. | MUST | 06 |
| FR-SRCH-05 | ISIN alapú keresés. | SHOULD | 06 |
| FR-SRCH-06 | A korábban már betöltött instrumentumok helyi adatbázisból azonnal megjelennek (külső hívás nélkül). | MUST | 06 |

**AC (FR-SRCH-03):** a „SAP” keresés legalább két külön találatot ad, ha a forrás több jegyzést ismer (pl. XETRA – EUR, NYSE – USD), és mindkettőnél látszik a saját pénzneme.

### 4.3. Automatikus adatlekérés (DATA, FX)

| ID | Követelmény | Prioritás | Fázis |
|---|---|---|---|
| FR-DATA-01 | Instrumentum kiválasztásakor automatikusan indul a lekérés: aktuális (napvégi/késleltetett) ár, árfolyam-előzmény, kimutatások, osztalék, ETF-metaadat és holdings – amit a forrás biztosít. | MUST | 06 |
| FR-DATA-02 | Minden adat normalizálva, forrással, lekérdezési idővel, időszakkal, pénznemmel és minőségi szinttel tárolódik. | MUST | 06 |
| FR-DATA-03 | Ha az elsődleges forrás nem ad adatot, a rendszer a tartalék forrást próbálja (fallback-lánc). | MUST | 06 |
| FR-DATA-04 | A hiányzó adat „Nincs adat”, nem 0; a becsült adat „Becslés” jelölést kap. | MUST | 06, 07 |
| FR-DATA-05 | Cache: friss adatnál nincs új külső hívás (TTL-ek: [07_DATA_SOURCES.md](07_DATA_SOURCES.md)). | MUST | 06 |
| FR-DATA-06 | Kézi frissítés gomb; a kvóta kimerülésekor egyértelmű üzenet. | MUST | 06 |
| FR-DATA-07 | Minden külső lekérésről napló (DataUpdateLog). | MUST | 06 |
| FR-FX-01 | Devizaárfolyam tényleges, dátummal ellátott forrásból (ECB / MNB referenciaárfolyam). | MUST | 06 |
| FR-FX-02 | Az átváltott érték mellett látszik az eredeti érték, az árfolyam és annak dátuma. | MUST | 07, 11 |
| FR-FX-03 | Alegység-kezelés (pl. GBX = penny → GBP/100). | MUST | 05, 06 |

**AC (FR-DATA-03):** szimulált elsődleges-forrás hiba esetén (integrációs teszt fixture-rel) a tartalék adat jelenik meg, és a forrás-jelvény a tartalék szolgáltatót mutatja.

### 4.4. Részvényelemzés (STK)

| ID | Követelmény | Prioritás | Fázis |
|---|---|---|---|
| FR-STK-01 | Overview fül: alapadatok (név, ticker, tőzsde, szektor, iparág, ország, piaci kapitalizáció, EV, ár, előző záró, 52 hetes csúcs/mélypont, kibocsátott részvények, float, EPS, béta, osztalék, osztalékhozam, pénznem). | MUST | 07 |
| FR-STK-02 | Financials: Income Statement idősor (Revenue, COGS, Gross Profit/Margin, OpEx, Operating Income/Margin, Net Income/Margin, EPS, Diluted EPS). | MUST | 07 |
| FR-STK-03 | Growth: Revenue/Net Income/EPS Growth, Operating Leverage több időszakra. | MUST | 07 |
| FR-STK-04 | Profitability: ROIC (dokumentált definícióval), ROE, ROA, margin-trendek. | MUST | 07 |
| FR-STK-05 | Balance Sheet: Cash, ST/LT/Total Debt, Total Assets/Liabilities, Equity, Net Debt/Net Cash, Debt/Equity. | MUST | 07 |
| FR-STK-06 | Cash Flow: OCF, CapEx, FCF, FCF Margin, FCF Conversion, osztalék, FCF after Dividend (and Debt Repayment), FCF Yield. | MUST | 07 |
| FR-STK-07 | Valuation: Market Cap, EV, P/E, Forward P/E (ha van forrás), P/FCF, P/S, P/B, EV/EBITDA (ha van adat), Dividend Yield, PEG. | MUST | 07 |
| FR-STK-08 | Quality Analysis: a 12 minőségi szempont (Business Quality … Future Outlook) egyenként értékelve, **indoklással**. | MUST | 10 |
| FR-STK-09 | Historikus árfolyamgrafikon időszakválasztóval (1H, 3H, 6H, YTD, 1É, 3É, 5É, 10É, Max – ameddig az adat elér). | MUST | 07 |
| FR-STK-10 | Minden mutatónál megtekinthető a képlet, a bemeneti adatok és a forrásuk (visszakövethetőség). | MUST | 07 |
| FR-STK-11 | Ha a kimutatás pénzneme eltér a kereskedési pénznemtől, az ár-alapú mutatók devizaátváltással számolnak, és ezt jelzik. | MUST | 07 |

**AC (FR-STK-07):** negatív EPS esetén a P/E cella „Nem értelmezhető (negatív EPS)” szöveget mutat, nem negatív vagy pozitív számot; unit és komponens teszt ellenőrzi.

### 4.5. DCF-értékelés (DCF)

| ID | Követelmény | Prioritás | Fázis |
|---|---|---|---|
| FR-DCF-01 | Hároméves explicit előrejelzés; kiinduló FCF választható: egyszerűsített FCF (OCF − CapEx), FCFF vagy FCFE. | MUST | 08 |
| FR-DCF-02 | FCFF + WACC → Enterprise Value → (− nettó adósság) → Equity Value; FCFE + saját tőke költsége → közvetlenül Equity Value. A két módszer nem keverhető. | MUST | 08 |
| FR-DCF-03 | Az egyszerűsített FCF jól láthatóan meg van különböztetve az FCFF-től és az FCFE-től, figyelmeztetéssel. | MUST | 08 |
| FR-DCF-04 | Kimenetek: PV-k évenként, Terminal Value, PV of TV, EV, Equity Value, Intrinsic Value per Share, Margin of Safety. | MUST | 08 |
| FR-DCF-05 | A feltételezések (növekedési ráták, diszkontráta, terminális növekedés, részvényszám, nettó adósság) módosíthatók; az eredmény azonnal frissül. | MUST | 08 |
| FR-DCF-06 | Szenzitivitási tábla (diszkontráta × terminális növekedés), cellánként egy részvényre jutó belső értékkel. | MUST | 08 |
| FR-DCF-07 | Ha diszkontráta ≤ terminális növekedés, a cella / modell „Érvénytelen (r ≤ g)” állapotú; nincs Gordon-féle TV. | MUST | 05, 08 |
| FR-DCF-08 | Bear / Base / Bull szcenárió saját feltételezésekkel; az eltéréseket okozó feltételezések táblázatban láthatók. | MUST | 08 |
| FR-DCF-09 | Hiányzó kritikus bemenetnél nincs belső érték, csak a hiányzó adatok listája. | MUST | 08 |
| FR-DCF-10 | A szcenáriók menthetők a felhasználó fiókjába. | SHOULD | 08 |

**AC (FR-DCF-07):** r = 3% és g = 3% bemenetre a motor `DISCOUNT_RATE_NOT_ABOVE_GROWTH` hibát ad; a szenzitivitási tábla adott cellája „Érvénytelen” feliratú.

### 4.6. ETF-elemzés (ETF)

| ID | Követelmény | Prioritás | Fázis |
|---|---|---|---|
| FR-ETF-01 | Overview: név, ticker, ISIN, tőzsde, kibocsátó, domicílium, alapdeviza, kereskedési deviza, AUM, benchmark, TER, replikáció, osztalékpolitika (ACC/DIST), fedezett/fedezetlen, indulás dátuma. | MUST | 09 |
| FR-ETF-02 | Holdings: Top 10, összes holding, vállalatszám, egyedi súlyok, effektív diverzifikáció. | MUST | 09 |
| FR-ETF-03 | Allocation / Geography / Sectors: ország, régió (USA/Európa/Japán/EM), szektor, piaci kapitalizáció, growth/value kitettség – csak tényleges holdings- vagy allokációs adatból. | MUST | 09 |
| FR-ETF-04 | Performance: 1H, 3H, 6H, YTD, 1É, 3É, 5É, 10É hozam, CAGR, Total Return, Dividend Return, Tracking Difference, Tracking Error, Max Drawdown, Volatility. | MUST | 09 |
| FR-ETF-05 | Costs: TER, becsült éves költség, hosszú távú TER-hatás, a TER és a Tracking Difference külön kezelve. | MUST | 09 |
| FR-ETF-06 | Dividends: kifizetések idősora (DIST), ACC esetén magyarázat az automatikus újrabefektetésről. | MUST | 09 |
| FR-ETF-07 | Holdings-fájl importja (CSV/XLSX) a kibocsátó hivatalos oldaláról: előnézet, validálás, forrás-URL és dátum rögzítése. | MUST | 09 |
| FR-ETF-08 | ETF-metaadat kézi rögzítése a KID/factsheet alapján (forrás-URL és dátum kötelező), „Felhasználói adat” jelöléssel. | MUST | 09 |
| FR-ETF-09 | Hiányzó holdings-adatnál egyértelmű figyelmeztetés; súlyokra nem következtetünk a piaci kapitalizációból. | MUST | 09 |
| FR-ETF-10 | ETF-kategória szűrők (Global, USA, Europe, Japan, EM, DM, Small/Mid/Large Cap, Growth, Value, Dividend, Technology, Healthcare, Financials, Energy, Bond). | SHOULD | 09 |
| FR-ETF-11 | ETF-ek összehasonlítása (költség, hozam, kockázat, átfedés). | MUST | 09 |
| FR-ETF-12 | ETF-re nem alkalmazunk automatikusan vállalati P/E, ROIC vagy DCF elemzést. | MUST | 09 |

**AC (FR-ETF-09):** holdings nélküli ETF oldalán az Allocation fül „Nincs összetételi adat – tölts fel hivatalos holdings-fájlt” üzenetet mutat, és a fülön nem jelenik meg grafikon.

### 4.7. AI-elemzés (AI)

| ID | Követelmény | Prioritás | Fázis |
|---|---|---|---|
| FR-AI-01 | Az AI csak az alkalmazás által kiszámolt mutatókat és a hiányzóadat-listát kapja; nem számol és nem talál ki adatot. | MUST | 10 |
| FR-AI-02 | Strukturált, validált kimenet: 5 fokozatú értékelés (Pozitív · Óvatosan pozitív · Semleges · Óvatosan negatív · Negatív), szempontonkénti indoklás, mellette/ellene szóló tényezők, kockázatok, értékeltség, DCF-értelmezés, figyelendő tényezők. | MUST | 10 |
| FR-AI-03 | Tény és feltételezés szétválasztása; bizonytalanság jelzése; az adatok dátuma. | MUST | 10 |
| FR-AI-04 | Meglévő pozíciónál külön értékelés: vállalat minősége ≠ aktuális értékeltség ≠ saját bekerülési ár. | MUST | 10 |
| FR-AI-05 | Szolgáltatófüggetlen adapter; API-kulcs csak a szerveren. | MUST | 10 |
| FR-AI-06 | Szabályalapú tartalék elemzés, ha nincs AI-kulcs, elfogyott a keret, vagy a válasz nem validálható. | MUST | 10 |
| FR-AI-07 | ETF- és portfólióelemzés AI-val. | SHOULD | 10 |
| FR-AI-08 | Kötelező figyelmeztetés: nem személyre szabott pénzügyi tanácsadás, nincs hozamígéret. | MUST | 10 |

**AC (FR-AI-01):** a validátor elutasítja azt az AI-választ, amely olyan számértéket említ egy mutatóra, amely nem szerepel a bemeneti pillanatképben; ilyenkor a szabályalapú elemzés jelenik meg (unit teszt fixture-rel).

### 4.8. Portfólió (PF), figyelőlista (WL), összehasonlítás (CMP), dashboard (DASH)

| ID | Követelmény | Prioritás | Fázis |
|---|---|---|---|
| FR-PF-01 | Több portfólió létrehozása, saját alapdevizával. | MUST | 11 |
| FR-PF-02 | Tranzakciótípusok: vétel, eladás, osztalék, díj, befizetés, kivét; mezők: instrumentum (jegyzés), mennyiség, ár, dátum, pénznem, díj, megjegyzés. | MUST | 11 |
| FR-PF-03 | Pozíciók számítása a tranzakciókból: mennyiség, átlagos bekerülési ár (és FIFO alternatíva), befektetett tőke. | MUST | 11 |
| FR-PF-04 | Realizált és nem realizált nyereség, osztalékbevétel, teljes hozam, napi változás. | MUST | 11 |
| FR-PF-05 | TWR (pénzáramlással korrigált) és MWR/XIRR hozam, egyértelműen megkülönböztetve az egyszerű hozamtól. | MUST | 11 |
| FR-PF-06 | Eloszlás: részvény/ETF, ország, szektor, deviza, egyedi súlyok, Top 10 koncentráció; ETF look-through, ahol van holdings-adat. | MUST | 11 |
| FR-PF-07 | Kockázat: volatilitás, drawdown (TWR-index alapján). | MUST | 11 |
| FR-PF-08 | Grafikonok: Portfolio Value, Performance, Asset/Country/Sector/Currency Allocation, Individual Asset Performance, Drawdown; időszakszűrővel. | MUST | 11 |
| FR-PF-09 | Devizaátváltás az alapdevizára, az árfolyam dátumának feltüntetésével. | MUST | 11 |
| FR-PF-10 | Eladásnál a mennyiség nem haladhatja meg a nyitott pozíciót (validáció). | MUST | 11 |
| FR-PF-11 | Kézi záróár-bevitel azokhoz a jegyzésekhez, amelyekhez nincs ingyenes árfolyamforrás (pl. Budapest, Tokió): dátum, ár, pénznem, forrás-URL kötelező; „Felhasználói adat” (D szint) jelöléssel. Döntés: 2026-12-19, ADR-0006. | MUST | 11 |
| FR-WL-01 | Figyelőlista: hozzáadás, eltávolítás, ár és napi változás. | MUST | 11 |
| FR-CMP-01 | 2–4 részvény vagy ETF összehasonlítása kulcsmutatók szerint. | SHOULD | 09 |
| FR-DASH-01 | Dashboard: teljes érték, napi változás, teljes hozam, legjobb/legrosszabb pozíciók, figyelmeztetések, figyelőlista, legutóbb elemzett instrumentumok, piaci áttekintés, kulcsmutatók. | MUST | 11 |
| FR-DASH-02 | Testreszabható dashboard. | COULD | post-MVP |

**AC (FR-PF-10):** 10 darabos pozícióból 11 darab eladását az űrlap és a szerveroldali validáció is elutasítja, magyar hibaüzenettel.

## 5. Nem funkcionális követelmények

| ID | Kategória | Követelmény | Ellenőrzés |
|---|---|---|---|
| NFR-01 | Pontosság | Pénzügyi számítás Decimal.js-sel; az előre kiszámolt tesztesetek eltérése ≤ 1e-9 (relatív), pénzösszegnél ≤ 0,005 az adott pénznemben. | Unit tesztek |
| NFR-02 | Visszakövethetőség | Minden mutató: képlet-ID, bemenetek, forrás, dátum. | Komponens teszt, kézi review |
| NFR-03 | Adatőszinteség | Nincs hiányzó adat 0-ként; nincs becslés tényként; mock adat DEMO/MOCK jelöléssel. | Kódreview, E2E |
| NFR-04 | Teljesítmény | Cache-elt elemzőoldal: LCP ≤ 2,5 s helyi hálózaton; keresési válasz cache-ből ≤ 300 ms (szerveroldali mérés). | Lighthouse, mérés |
| NFR-05 | Megbízhatóság | Külső API-hívás: időkorlát (alap 10 s), legfeljebb 2 újrapróbálkozás exponenciális várakozással, 429-nél kvótakezelés; egy forrás hibája nem töri el az oldalt. | Integrációs tesztek |
| NFR-06 | Biztonság | Titkok csak szerveroldalon; RLS minden táblán; bemenetvalidálás Zod-dal; lásd [11_SECURITY.md](11_SECURITY.md). | Security review, RLS teszt |
| NFR-07 | Adatvédelem | Az AI-szolgáltató nem kap személyes azonosítót; portfólióelemzésnél csak aggregált adatot. | Kódreview |
| NFR-08 | Hozzáférhetőség | WCAG 2.2 AA cél; billentyűzettel bejárható; a szín nem az egyetlen jelentéshordozó. | axe teszt, kézi ellenőrzés |
| NFR-09 | Reszponzivitás | 360 px-től 2560 px szélességig használható; elsődleges cél ≥ 1280 px. | Playwright viewport tesztek |
| NFR-10 | Karbantarthatóság | TypeScript strict, ESLint hiba nélkül, rétegszabályok ESLinttel kikényszerítve; domain-lefedettség ≥ 95% (sor), ≥ 90% (ág). | CI |
| NFR-11 | Lokalizáció | Magyar felület; `hu-HU` szám-, pénznem- és dátumformátum (pl. `1 234 567,89 Ft`, `2026. 12. 19.`). | Unit teszt a formázókra |
| NFR-12 | Költség | Működés 0 Ft-os keretekkel; kvóták a [07_DATA_SOURCES.md](07_DATA_SOURCES.md) szerint. | Kvótanapló |
| NFR-13 | Licenc | Csak olyan forrás, amelynek feltételei megengedik a személyes használatot; nincs nem hivatalos scraping. | Adatforrás-review |
| NFR-14 | Dokumentáció | Minden fázis kezdőknek követhető, a 21 kötelező fejezettel. | Dokumentáció-ellenőrző szkript |

## 6. Adatkövetelmények (összefoglaló)

Minden tárolt pénzügyi adatpont kötelező kísérőadatai: **érték** (vagy `NULL`), **pénznem**, **mértékegység**, **időszak**
(pl. FY2025, Q3 2026, TTM), **forrás** (szolgáltató-ID és -hivatkozás, pl. SEC accession number), **lekérdezés ideje**,
**közzététel/érvényesség dátuma**, **késleltetés típusa** (valós idejű / késleltetett / napvégi / időszakos), **státusz**
(tényleges / becsült / származtatott / felhasználói / hiányzó), **minőségi szint** (A–D, lásd [07_DATA_SOURCES.md](07_DATA_SOURCES.md)).

## 7. Külső integrációk

Adatforrások: SEC EDGAR, filings.xbrl.org, OpenFIGI, Frankfurter (ECB/MNB), valamint ingyenes keretes aggregátorok
(Alpha Vantage, Financial Modeling Prep, Twelve Data, Finnhub, EODHD) – a kiválasztás és indoklás a [07_DATA_SOURCES.md](07_DATA_SOURCES.md)-ben.
AI: Google Gemini, Groq, Mistral, OpenRouter (ingyenes keretek, ellenőrzendő), opcionálisan Anthropic Claude (fizetős) – [08_AI_ANALYSIS.md](08_AI_ANALYSIS.md).

## 8. MVP, post-MVP és hatókörön kívüli elemek

### 8.1. MVP (Phase 01–11)

Minden `MUST` prioritású követelmény a fenti táblázatokból.

### 8.2. Post-MVP (későbbi bővítés)

- Testreszabható dashboard (FR-DASH-02), árriasztások és e-mail értesítés.
- Brókeri tranzakció-import (CSV), osztalékadó-jóváírás részletes kezelése.
- Kétnyelvű felület (HU/EN).
- Fizetős, nagyobb lefedettségű adatforrás adaptere (pl. teljes globális fundamentumok, UCITS holdings API; a budapesti és tokiói árfolyamok automatikus lekérése – a felhasználó 2026-12-19-én nyitva hagyta ezt a lehetőséget).
- Negyedéves EU-fundamentumok; becslések (konszenzus EPS) forrásból.
- PWA (telepíthető webalkalmazás), offline olvasás.
- Kötvények, árupiaci ETC-k részletes elemzése.

### 8.3. Hatókörön kívül (nem készül el)

- Natív mobilalkalmazás (React Native, Expo, Android/iOS) – kifejezetten tiltott.
- Valós idejű (tick-szintű) árfolyamok, kereskedés, megbízásküldés brókerhez.
- Adóbevallás-készítés (az alkalmazás nem adószámítási eszköz).
- Személyre szabott befektetési tanácsadás, vételi/eladási utasítás.
- Nyilvános, többfelhasználós szolgáltatás és az adatok újraközlése (licenc miatt).
- Opciók, határidős termékek, kriptoeszközök.

## 9. Nyitott kérdések és feltételezések

| ID | Téma | Állapot |
|---|---|---|
| Q-01 | Alapdeviza HUF – feltételezés, a beállításokban váltható. | Feltételezés (jóváhagyott terv része) |
| Q-02 | Költségkeret 0 Ft – fizetős forrás csak a felhasználó döntésével. | Feltételezés |
| Q-03 | A pontos elsődleges/tartalék szolgáltatók a Phase 06 elején, saját API-kulccsal végzett próbalekérésekkel véglegesednek. | Nyitott – Phase 06 |
| Q-04 | Az AI-szolgáltató pontos kiválasztása az aktuális ingyenes feltételek alapján a Phase 10 elején. | Nyitott – Phase 10 |
| Q-05 | Bekerülési ár módszere: alapértelmezés átlagár, alternatíva FIFO. A magyar adószabályokra az alkalmazás nem ad garanciát. | Döntés: átlagár + FIFO opció |
