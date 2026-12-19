# 07 – Adatforrások

| Mező | Érték |
|---|---|
| Dokumentum verziója | 1.0 |
| Kutatás dátuma | 2026-12-19 |
| Felhasználási kör | **Személyes, nem kereskedelmi** használat (ez a licencek értelmezésének alapja) |
| Kapcsolódó | [ADR-0005](adr/ADR-0005-provider-adapters-with-fallback.md) · [ADR-0006](adr/ADR-0006-mvp-data-source-selection.md) · [04_SYSTEM_ARCHITECTURE.md](04_SYSTEM_ARCHITECTURE.md#8-provider-registry-és-fallback) |

> **Fontos:** az ingyenes keretek és a felhasználási feltételek gyakran változnak. Az alábbi adatok a megjelölt dátumon,
> a megjelölt forrásból származnak. Ahol a hivatalos oldalt nem sikerült elolvasni, ott a táblázat **ELLENŐRIZENDŐ**
> jelölést tartalmaz. A végleges kiválasztás a **Phase 06 elején**, saját API-kulccsal végzett próbalekérésekkel történik (6. fejezet).

## 1. Követelmények az adatforrásokkal szemben

1. Ingyenes vagy ingyenes kerettel használható, **személyes használatra engedélyezett**.
2. Hivatalos API vagy hivatalos letöltés – **nem hivatalos végpont és weboldal-scraping kritikus funkcióhoz tilos**.
3. Az alkalmazás belső modellje nem függhet egyetlen szolgáltató formátumától (adapter + normalizáló, [ADR-0005](adr/ADR-0005-provider-adapters-with-fallback.md)).
4. Minden adat mellé: forrás, lekérdezési idő, időszak, késleltetés, minőségi szint.
5. Nincs adat-újraközlés harmadik félnek (személyes használat).

## 2. Adatminőségi szintek

| Szint | Jelentés | Példa |
|---|---|---|
| **A** | Hivatalos, szabályozott bejelentésből (a kibocsátó vagy hatóság közli) | SEC EDGAR XBRL, ESEF-jelentés, ECB-referenciaárfolyam |
| **B** | Kereskedelmi aggregátor API-ja | Alpha Vantage, FMP, Twelve Data |
| **C** | A kibocsátó hivatalos fájlja, a felhasználó tölti fel | iShares holdings CSV, Vanguard XLSX |
| **D** | Felhasználói kézi bevitel (forrás-URL és dátum kötelező) | TER a KID-dokumentumból |

## 3. Értékelt szolgáltatók

### 3.1. Összefoglaló táblázat

| Szolgáltató | Ingyenes keret (forrás, dátum) | Kulcs | Piacok (ingyenes keret) | Fundamentumok | ETF-adat | Licenc / használat | Értékelés |
|---|---|---|---|---|---|---|---|
| **SEC EDGAR** (data.sec.gov) | Ingyenes; **max. 10 kérés/s**; kötelező User-Agent fejléc (alkalmazásnév + kapcsolattartó e-mail) – sec.gov „Accessing EDGAR Data” | Nem | USA (SEC-bejelentők) | **Igen** – XBRL `companyfacts` (US GAAP), éves és negyedéves | Nem (alapszinten) | Amerikai közhatósági adat | **Elsődleges USA-fundamentumokra** |
| **filings.xbrl.org** (XBRL International) | Ingyenes JSON API (`/api`, JSON:API szabvány); tömeges indexhez statikus fájlok (`/indexes/filings-{ÉV}.json`) | Nem | EU/EGT (ESEF), részben UK | **Igen** – éves IFRS-jelentések xBRL-JSON formában; a gyűjtemény nem teljes | Nem | Az About oldal szerint „nincs korlátozás az adatok felhasználására” – a „Terms of use” szakasz szövege **ELLENŐRIZENDŐ** | **Elsődleges EU-fundamentumokra (éves)** |
| **OpenFIGI** (Bloomberg) | Kulcs nélkül: 25 kérés/perc, 10 tétel/kérés; kulccsal: 25 kérés/6 s, 100 tétel/kérés; napi/havi limit nincs – openfigi.com/api | Opcionális (ingyenes) | Globális | Nem | Azonosítás | Ingyenes, nyílt szimbológia | **Azonosításra** (ticker ↔ ISIN ↔ FIGI ↔ tőzsdekód) |
| **GLEIF** | Nyílt API (LEI-rekordok, ISIN–LEI megfeleltetés) | Nem | Globális | Nem | Nem | CC0 nyílt adat – **ELLENŐRIZENDŐ** | Opcionális: ISIN → LEI (ESEF-jelentés megtalálásához) |
| **Frankfurter** (frankfurter.dev) | Ingyenes, kulcs nélkül; v2 API; szolgáltatók: ECB (EUR-bázis, banki napokon), MNB (HUF, 1999-től); középárfolyam | Nem | Deviza | – | – | ECB/MNB referenciaadat, forrásmegjelöléssel | **Elsődleges devizaforrás** |
| **Alpha Vantage** | **25 kérés/nap** (support oldal); a napi idősor ingyen csak „compact” (utolsó 100 pont), a teljes előzmény prémium – alphavantage.co | Igen (ingyenes) | Globális példák a dokumentációban (pl. `TSCO.LON`, `MBG.DEX`, `SHOP.TRT`); hivatalos tőzsdelista nincs | Van végpont (INCOME_STATEMENT stb.); ingyenes elérhetőség **ELLENŐRIZENDŐ** | `ETF_PROFILE` (nettó eszköz, TER, holdings, szektorallokáció) – ingyenes elérhetőség **ELLENŐRIZENDŐ** | Ingyenes kulcs; kereskedelmi célra külön megállapodás | **Globális keresés/árfolyam tartaléka**, a szűk keret miatt csak célzottan |
| **Financial Modeling Prep (FMP)** | 250 kérés/nap, 500 MB / 30 nap sávszélesség (FMP saját blogja és harmadik felek); a hivatalos árazási oldal **nem volt elérhető (HTTP 403)** | Igen | **ELLENŐRIZENDŐ** (a nemzetközi lefedettség csomagfüggő) | Van; ingyenes keretben **ELLENŐRIZENDŐ** | Van; ingyenes keretben **ELLENŐRIZENDŐ** | **ELLENŐRIZENDŐ** | Jelölt: keresés, profil, USA-ár |
| **Twelve Data** | Basic: 8 kredit/perc, **800 kredit/nap** – twelvedata.com/pricing | Igen | Basic: 3 piac (USA részvény/ETF, deviza, kripto); globális EOD csak a Grow csomagtól | **Nem** (Basic) | Csak piaci adat; összetétel nincs | „Basic is not licensed for commercial use”; egyéni csomag: személyes/belső használat | **USA-árfolyam tartalék** |
| **Finnhub** | 60 kérés/perc (több forrás egyezően); a hivatalos árazási oldal JavaScripttel renderelt, **nem olvasható → ELLENŐRIZENDŐ** | Igen | Valószínűleg USA (harmadik felek szerint) – **ELLENŐRIZENDŐ** | **ELLENŐRIZENDŐ** | **ELLENŐRIZENDŐ** | **ELLENŐRIZENDŐ** | Opcionális jelölt |
| **EODHD** | 20 hívás/nap; fundamentum-kérés 10 hívásba kerül; egyszeri 500 hívásos bónusz (harmadik fél, 2026-09) | Igen | Globális (fizetős) | Korlátozott | Korlátozott | – | Túl szűk – nem része az MVP-nek |
| **Stooq** | 2026 eleje óta CAPTCHA-val igényelt kulcs és napi korlát (harmadik felek szerint); hivatalos felhasználási feltétel nem található | Igen | Globális árfolyam | Nem | Nem | **Nem tisztázott** | **Kizárva** (tisztázatlan feltételek) |
| Yahoo Finance (nem hivatalos végpontok) | – | – | – | – | – | Nem hivatalos, a feltételek tiltják | **Kizárva** |
| ETF-kibocsátók weboldalai (iShares, Vanguard, Amundi, Xtrackers, SPDR, Invesco) | A felhasználó a böngészőben tölti le a hivatalos holdings-fájlt | – | UCITS ETF-ek | – | **Holdings, súlyok** | Személyes letöltés és feltöltés; **az alkalmazás nem tölt le automatikusan** a kibocsátói oldalakról | **UCITS holdings forrása (C szint)** |

### 3.2. Szolgáltató-specifikus részletek

**SEC EDGAR**
- Ticker → CIK: `https://www.sec.gov/files/company_tickers.json`
- Bejelentések: `https://data.sec.gov/submissions/CIK##########.json` (10 jegyű, nullákkal kitöltött CIK)
- Összes XBRL-tény: `https://data.sec.gov/api/xbrl/companyfacts/CIK##########.json`
- Kötelező fejléc: `User-Agent: StockEtfAnalyzer <kapcsolattartó e-mail>` – az értéket a `SEC_USER_AGENT` környezeti változó tartalmazza (a felhasználó adja meg; **nem kerül a kódba**).
- Szabályok: ≤ 10 kérés/s (az adapter 5 kérés/s-re korlátoz), gzip, cache.
- US GAAP címke-megfeleltetés (részlet, a Phase 06-ban bővül): Revenue → `Revenues` | `RevenueFromContractWithCustomerExcludingAssessedTax` | `SalesRevenueNet`; COGS → `CostOfRevenue` | `CostOfGoodsAndServicesSold`; Operating Income → `OperatingIncomeLoss`; Net Income → `NetIncomeLoss`; EPS → `EarningsPerShareBasic` / `EarningsPerShareDiluted`; Cash → `CashAndCashEquivalentsAtCarryingValue`; OCF → `NetCashProvidedByUsedInOperatingActivities`; CapEx → `PaymentsToAcquirePropertyPlantAndEquipment`; Shares → `dei:EntityCommonStockSharesOutstanding`.
- A tagek nem egységesek a vállalatok között → a normalizáló prioritási listát használ, és rögzíti, melyik tag adta az értéket (`source_ref`).

**filings.xbrl.org**
- API: `https://filings.xbrl.org/api/filings?filter[country]=DE` (JSON:API), `entities` erőforrás (LEI alapján).
- A filing rekordja hivatkozik az xBRL-JSON kimenetre; IFRS-címkék, pl. `ifrs-full:Revenue`, `ifrs-full:ProfitLossAttributableToOwnersOfParent`, `ifrs-full:CashFlowsFromUsedInOperatingActivities`, `ifrs-full:PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities`, `ifrs-full:Assets`, `ifrs-full:Equity`, `ifrs-full:BasicEarningsLossPerShare`.
- Csak **éves** jelentés; a negyedéves EU-adat post-MVP.
- Tömeges használatnál az index-fájlokat kell használni; a projekt csak célzott lekérést végez.

**OpenFIGI**
- `POST https://api.openfigi.com/v3/mapping` – pl. `[{"idType":"ID_ISIN","idValue":"IE00BK5BQT80"}]` → tickerek, tőzsdekódok (`exchCode`), `securityType`.
- `POST https://api.openfigi.com/v3/search` – kulcsszavas keresés.
- Kulcs a `X-OPENFIGI-APIKEY` fejlécben (`OPENFIGI_API_KEY`).
- **Pénznemet nem ad vissza** → a kereskedési pénznem az árfolyamforrás metaadatából jön (FR-SRCH-04).

**Frankfurter**
- v2 API, ECB és MNB szolgáltatóval; példa: `https://api.frankfurter.dev/v2/rate/EUR/HUF`. A pontos paraméterezés: https://frankfurter.dev/docs/ (a Phase 06-ban ellenőrizve).
- Az ECB csak banki napokon frissít; hétvégén és ünnepnapon a legutóbbi banki nap árfolyama érvényes → `FX_RATE_FROM_PREVIOUS_DAY` jelölés.
- Konverziós végpont nincs: az átváltást a domain végzi (P-14).

## 4. MVP-kiválasztás (javaslat – a Phase 06-ban véglegesítendő)

| Képesség | Elsődleges | Tartalék | Ha egyik sem ad adatot |
|---|---|---|---|
| Keresés | Helyi adatbázis → FMP keresés (ELLENŐRIZENDŐ) | Alpha Vantage `SYMBOL_SEARCH` | „Nincs találat” + ISIN-keresés javaslata |
| Azonosítás (ISIN, FIGI, MIC) | OpenFIGI | GLEIF (LEI) | Az azonosító mező üres („Nincs adat”) |
| Árfolyam + előzmény – USA | FMP (ELLENŐRIZENDŐ) | Twelve Data → Alpha Vantage | Hibaüzenet + utolsó tárolt adat a dátumával |
| Árfolyam + előzmény – nem USA | Alpha Vantage (napi 100 pont; a hosszú előzmény heti/havi idősorból – ELLENŐRIZENDŐ) | FMP (ha lefedi) | Mint fent |
| Fundamentumok – USA | SEC EDGAR | FMP → Alpha Vantage | „Nincs adat” |
| Fundamentumok – EU (éves, IFRS) | filings.xbrl.org | FMP → Alpha Vantage | „Nincs adat” |
| Fundamentumok – egyéb piac | FMP / Alpha Vantage (ha van) | – | „Nincs adat – a piac fundamentumai ingyenes forrásból nem elérhetők” |
| Osztalék | Alpha Vantage / FMP | SEC (ha közölt) | „Nincs adat” |
| ETF-profil és holdings – USA ETF | Alpha Vantage `ETF_PROFILE` (ELLENŐRIZENDŐ) | FMP | Fájlimport javaslata |
| ETF – UCITS | Kibocsátói fájl importja (C) + kézi metaadat a KID-ből (D) | – | Figyelmeztetés (FR-ETF-09) |
| Devizaárfolyam | Frankfurter (ECB) | Frankfurter (MNB) | `CURRENCY_MISMATCH` – nincs átváltott érték |
| Valós idejű adat | **Nincs** (hatókörön kívül) | – | A felület „Napvégi / késleltetett” jelölést mutat |

### 4.1. Lefedettségi szintek („Globális” döntés megvalósítása)

| Szint | Piacok | Mit kapsz? |
|---|---|---|
| **1. szint** | USA (SEC-bejelentők) | Teljes részvényelemzés, negyedéves és éves adatok, DCF |
| **2. szint** | EU/EGT (ESEF) | Éves fundamentumok, DCF éves adatokból; árfolyam az aggregátortól |
| **3. szint** | Egyéb (pl. Japán, Kanada, BÉT) | Árfolyam és alapadat, ha az aggregátor ad; fundamentum csak akkor, ha az aggregátor ingyen közli |
| ETF | Globális | Árfolyam-alapú mutatók mindenhol; összetétel API-ból (főleg USA) vagy fájlimportból (UCITS) |

A felület minden instrumentumnál megmutatja a lefedettségi szintet és a hiányzó adatcsoportokat.

## 5. Kvóták és frissítés

### 5.1. Napi kérési költségvetés (személyes használat, becslés)

| Szolgáltató | Keret | Tervezett felhasználás |
|---|---|---|
| Alpha Vantage | 25/nap | ≤ 20: nem USA-jegyzések napi záróára (portfólió + figyelőlista), ≤ 5: keresés/ETF-profil |
| FMP | 250/nap (ELLENŐRIZENDŐ) | Keresés, USA-árfolyamok, profilok |
| Twelve Data | 800 kredit/nap, 8/perc | USA-árfolyam tartalék |
| SEC EDGAR | 10/s (az adapter 5/s-re korlátoz) | Kimutatások (heti frissítés) |
| OpenFIGI | 25/6 s kulccsal | Azonosítás kötegben (≤ 100 tétel/kérés) |
| Frankfurter | kulcs nélkül, fair use | Napi 1–2 kérés |

**Következmény:** a nem USA-jegyzések napi frissítése legfeljebb ~20 instrumentumra fér bele ingyen. Ezt a beállítások oldal
kvótajelzője mutatja; túllépéskor az utolsó tárolt adat jelenik meg a dátumával.

### 5.2. TTL-ek

A frissességi idők megegyeznek a [04_SYSTEM_ARCHITECTURE.md 9. fejezetével](04_SYSTEM_ARCHITECTURE.md#9-cache--frissítési-és-kvótastratégia).

### 5.3. Hibakezelés a forrásoknál

| Helyzet | Viselkedés |
|---|---|
| HTTP 429 / kvóta | `RATE_LIMITED` / `QUOTA_EXHAUSTED`, a következő szolgáltató a láncban; nincs újrapróbálás ugyanannál |
| Időtúllépés (10 s) | Legfeljebb 2 újrapróbálás exponenciális várakozással (0,5 s, 1,5 s), utána a következő szolgáltató |
| 4xx (nem 429) | Nincs újrapróbálás; `NOT_FOUND` vagy `UPSTREAM_ERROR` |
| Érvénytelen válasz (Zod-hiba) | `INVALID_RESPONSE`, naplózás (válaszminta titok nélkül), következő szolgáltató |
| Alpha Vantage „Note”/„Information” üzenet 200-as státusszal | Kvótaüzenetként kezelendő → `RATE_LIMITED` |

## 6. Ellenőrzési protokoll a Phase 06 elején

1. Kulcs regisztrálása (FMP, Alpha Vantage, Twelve Data, OpenFIGI; opcionálisan Finnhub) – a kulcsok a `.env.local` fájlba kerülnek.
2. A felhasználási feltételek (ToS) elolvasása; a releváns pontok rögzítése ebben a dokumentumban (dátummal).
3. **Próbakészlet:** `AAPL` (XNAS, USA részvény) · `SAP` (XETR, EU részvény) · `OTP` (XBUD, BÉT) · `7203` (XTKS, Japán) · `SPY` (ARCX, USA ETF) · `VWCE` (XETR, UCITS ETF) · `IWDA` (XAMS, UCITS ETF) · `CSPX` (XLON, UCITS ETF, USD-ben jegyezve).
4. Minden szolgáltatónál rögzítjük: keresés találata, pénznem, ár, előzmény hossza, kimutatások, ETF-adat, válaszidő, kvótaköltség.
5. Az eredményből lefedettségi mátrix készül; a 4. fejezet táblázata és az [ADR-0006](adr/ADR-0006-mvp-data-source-selection.md) frissül.

## 7. ETF-kibocsátói fájlok (UCITS holdings)

| Kibocsátó | Jellemző formátum | Megjegyzés |
|---|---|---|
| iShares (BlackRock) | CSV (fejléc előtti metaadat-sorokkal) | A „Detailed holdings” letöltés; dátum a fájl fejlécében |
| Vanguard | XLSX | Több munkalap |
| Xtrackers (DWS) | XLSX | |
| Amundi | XLSX | |
| SPDR (State Street) | XLSX | |
| Invesco | CSV/XLSX | |

**Import-folyamat (Phase 09):** fájlfeltöltés (max. 5 MB) → kibocsátó-felismerés vagy kézi oszlop-megfeleltetés → előnézet → validálás
(súlyösszeg 0,98–1,02 között, kötelező oszlopok, dátum) → mentés `etf_holdings_snapshots` + `etf_holdings` táblába, fájl-hash-sel és forrás-URL-lel.
A fájlformátumok változhatnak → a parserekhez fixture-alapú teszt tartozik.

## 8. Környezeti változók (adatforrások)

| Változó | Kötelező? | Megjegyzés |
|---|---|---|
| `SEC_USER_AGENT` | Igen (Phase 06) | pl. `StockEtfAnalyzer <saját e-mail>` – a felhasználó tölti ki |
| `ALPHA_VANTAGE_API_KEY` | Igen | |
| `FMP_API_KEY` | Javasolt | |
| `TWELVE_DATA_API_KEY` | Opcionális | |
| `OPENFIGI_API_KEY` | Javasolt | Kulcs nélkül is működik, alacsonyabb limittel |
| `FINNHUB_API_KEY` | Opcionális | Csak ha a Phase 06 ellenőrzése indokolja |

Minden kulcs **szerveroldali** (nincs `NEXT_PUBLIC_` előtag).

## 9. Források (2026-12-19)

- SEC – Accessing EDGAR Data: https://www.sec.gov/os/accessing-edgar-data
- SEC – EDGAR APIs: https://www.sec.gov/search-filings/edgar-application-programming-interfaces
- filings.xbrl.org – About: https://filings.xbrl.org/about.html · API: https://filings.xbrl.org/docs/api
- OpenFIGI – API: https://www.openfigi.com/api/documentation
- Frankfurter – Docs: https://www.frankfurter.dev/docs/ · ECB: https://frankfurter.dev/providers/ecb/ · MNB: https://frankfurter.dev/providers/mnb/
- Alpha Vantage – Support: https://www.alphavantage.co/support/ · Premium: https://www.alphavantage.co/premium/ · Docs: https://www.alphavantage.co/documentation/
- Twelve Data – Pricing: https://twelvedata.com/pricing · Credits: https://support.twelvedata.com/en/articles/5615854-credits
- FMP – (hivatalos árazás nem volt elérhető) https://site.financialmodelingprep.com/developer/docs/pricing
- Finnhub – Pricing: https://finnhub.io/pricing (JavaScripttel renderelt)
- EODHD – Pricing: https://eodhd.com/pricing
- Stooq kulcskövetelmény (harmadik fél): https://github.com/pydata/pandas-datareader/issues/1012
