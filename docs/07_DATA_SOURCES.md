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
- Kötelező fejléc: `User-Agent: EquityAnalyst <kapcsolattartó e-mail>` – az értéket a `SEC_USER_AGENT` környezeti változó tartalmazza (a felhasználó adja meg; **nem kerül a kódba**).
- Szabályok: ≤ 10 kérés/s (az adapter 5 kérés/s-re korlátoz), gzip, cache.
- US GAAP címke-megfeleltetés (részlet, a Phase 06-ban bővül): Revenue → `Revenues` | `RevenueFromContractWithCustomerExcludingAssessedTax` | `SalesRevenueNet`; COGS → `CostOfRevenue` | `CostOfGoodsAndServicesSold`; Operating Income → `OperatingIncomeLoss`; Net Income → `NetIncomeLoss`; EPS → `EarningsPerShareBasic` / `EarningsPerShareDiluted`; Cash → `CashAndCashEquivalentsAtCarryingValue`; OCF → `NetCashProvidedByUsedInOperatingActivities`; CapEx → `PaymentsToAcquirePropertyPlantAndEquipment`; Shares → `dei:EntityCommonStockSharesOutstanding`.
- A tagek nem egységesek a vállalatok között → a normalizáló prioritási listát használ, és rögzíti, melyik tag adta az értéket (`source_ref`).
- **Megvalósítva (T-06-07)**, valódi AAPL- és SAP-adatokon ellenőrizve. Független forrással is egyezik: AAPL FY2026 az FMP-vel, SAP FY2025 az Alpha Vantage-dzsel. A teljes megfeleltetés: `src/infrastructure/providers/shared/xbrl-line-mapping.ts` (közös a filings.xbrl.org-adapterrel).
  - A tények `fy` / `fp` mezője a **bejelentés** évét jelöli, ezért nem használjuk. Az időszakot a `start`–`end` adja: 350–380 nap = év, 84–98 nap = negyedév. A 6 és 9 hónapos halmozott tények kimaradnak. Az évzáró hónap a tényekből derül ki; a január első hetében záruló (52/53 hetes) év az előző évhez tartozik.
  - Csak a `10-K`, `10-Q`, `20-F`, `40-F` (és `/A` módosításaik) tényei számítanak, a 8-K-é nem. Időszakonként a legkésőbb bejelentett érték érvényes. Ha a korábbi bejelentés más értéket közölt, a jelölés `isRestated`.
  - A beszámolási pénznem a leggyakoribb pénzegység. A 20-F „kényelmi” átszámításai (pl. SAP 2017: USD) így kimaradnak.
  - A 10-Q a cash flow-t halmozottan közli, ezért negyedéves cash flow csak a Q1-hez van. A Q4 sincs közvetlenül közölve. Ezek származtatása (pl. FY − 9 hónap) a domain feladata.
  - Az IFRS-es SAP a capexet a tágabb `PurchaseOfPropertyPlantAndEquipmentIntangibleAssetsOtherThanGoodwill…` címkén közli (az immateriális javakkal együtt). Ez tartalékcímke; a `lineSources` mutatja, melyik címke adta az értéket.
  - Ticker → CIK: `company_tickers_exchange.json` (≈ 0,5 MB, 24 órás memóriacache). A SEC-tickerben a részvényosztályt kötőjel jelöli (BRK-B).

**filings.xbrl.org**
- API: `https://filings.xbrl.org/api/filings?filter[country]=DE` (JSON:API), `entities` erőforrás (LEI alapján).
- A filing rekordja hivatkozik az xBRL-JSON kimenetre; IFRS-címkék, pl. `ifrs-full:Revenue`, `ifrs-full:ProfitLossAttributableToOwnersOfParent`, `ifrs-full:CashFlowsFromUsedInOperatingActivities`, `ifrs-full:PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities`, `ifrs-full:Assets`, `ifrs-full:Equity`, `ifrs-full:BasicEarningsLossPerShare`.
- Csak **éves** jelentés; a negyedéves EU-adat post-MVP.
- Tömeges használatnál az index-fájlokat kell használni; a projekt csak célzott lekérést végez.
- **Megvalósítva (T-06-08)**, valódi OTP-adatokon ellenőrizve (2026-12-19):
  - Bejelentéslista: `GET /api/entities/{LEI}/filings?sort=-period_end`. Évente nyelvi változatonként külön bejelentés van (OTP: `-en` és `-hu`). A hibás validálású bejelentésnél nincs `json_url` (OTP 2021). A `published` a közzététel napja.
  - xBRL-JSON: **az értékek kanonikus szövegek** (`"1146325000000.0"`). **A záró éjfél kizáró:** a `2025-01-01T00:00:00/2026-01-01T00:00:00` időszak 2025-01-01 – 2025-12-31, a `2026-01-01T00:00:00` időpont pedig a 2025-12-31-i fordulónap.
  - Csak a dimenzió nélküli tény a fő sor; a tengelyes (pl. `ComponentsOfEquityAxis`) és a nyelvi tények kimaradnak. Egy jelentés 10–22 MB, és a tárgyévet meg az összehasonlító előző évet tartalmazza.
  - **Előjel:** az OTP a befizetett adót negatívan tagolja (−285 853 M HUF), az osztalékot pozitívan. A kiáramlás-sorokra a normalizáló abszolút értéket vesz (`OUTFLOW_LINES`).
  - Banknál (OTP) nincs `Revenue`. Az időszakot a `ProfitLoss` horgonyozza, az árbevétel `null`.
  - **LEI (T-06-12):** (1) GLEIF ISIN → LEI (`filter[isin]`; SAP: 1 találat, OTP: 0); (2) filings.xbrl.org `entities?filter[name]=` pontos névegyezéssel („OTP Bank Nyrt.” → 1 találat). A GLEIF névkeresése szándékosan nincs használva: „OTP Bank” 6 találatot ad (romániai bank, szakszervezet …). Kétes esetben nincs LEI → az ESEF-kimutatás kimarad.

**OpenFIGI**
- `POST https://api.openfigi.com/v3/mapping` – pl. `[{"idType":"ID_ISIN","idValue":"IE00BK5BQT80"}]` → tickerek, tőzsdekódok (`exchCode`), `securityType`.
- `POST https://api.openfigi.com/v3/search` – kulcsszavas keresés.
- Kulcs a `X-OPENFIGI-APIKEY` fejlécben (`OPENFIGI_API_KEY`).
- **Pénznemet nem ad vissza** → a kereskedési pénznem az árfolyamforrás metaadatából jön (FR-SRCH-04).
- Megvalósítva (T-06-06), valódi válaszokkal ellenőrizve:
  - A `mapping` „nincs találat” (`{"warning":"No identifier found."}`) és hibás tétel (`{"error":"…"}`) esetén is **HTTP 200**-at ad. A kulcs nélküli `search` gyorsan 429-et ad, sima szöveges törzzsel.
  - Egy ISIN sok sort ad: SAP 263, AAPL 304, VWCE 179. A leképezhető tőzsdekódú részvény/ADR/ETF-sorok maradnak meg: SAP 8, AAPL 14, VWCE 6.
  - **A VWCE xetrás jegyzése csak az összevont `GR` kóddal szerepel** (nincs `GY`), ezért az OpenFIGI-ből a Xetrához nem jön. Ezt a keresési lánc következő forrása (Twelve Data: `XETR`, EUR) pótolja.

**Alpha Vantage** (megvalósítva: T-06-09; valódi válaszokon ellenőrizve, 2026-12-19)
- Egy adapter négy porttal: keresés (`SYMBOL_SEARCH`), napvégi ár (`GLOBAL_QUOTE`), idősor (`TIME_SERIES_DAILY` – ingyen csak az utolsó 100 nap; `TIME_SERIES_WEEKLY` / `MONTHLY` – teljes előzmény), osztalék (`DIVIDENDS`), ETF (`ETF_PROFILE`), kimutatások (`INCOME_STATEMENT` + `BALANCE_SHEET` + `CASH_FLOW` = **3 kérés**).
- Kérésfékező: legalább 2 s két kérés között (példányonként; az élő próbán az 1,1 s kevés volt: T-06-16). A HTTP 200-zal jövő `Information` / `Note` üzenet → `RATE_LIMITED`, a csak prémium végpontra utaló → `UNSUPPORTED`, az `Error Message` (pl. `OTP.BUD`) → `NOT_FOUND`, az üres `Global Quote` → `NOT_FOUND`.
- Az `ETF_PROFILE` nem ad nevet és pénznemet; a `GLOBAL_QUOTE` és az idősor sem ad pénznemet. A pénznem ezért a jegyzésé.
- Az **`netIncome` a tulajdonosokra jutó** eredmény (SAP 2025: 7161 M = SEC `ProfitLossAttributableToOwnersOfParent`).
- **Adathibák** a valódi válaszokban: AAPL-osztalék 2022-12-23-án **0,0** összeggel (kimarad); az osztalék a splitekre **nem igazított** (AAPL 2016: 0,57); SAP 2026 Q3 árbevétele `10208998677` (nem kerek, aggregátori becslés gyanús – B minőség).
- A mérleg- és cash-flow-fixture a dokumentáció nyilvános `demo` kulcsos IBM-példájából van (saját kulcs és kvóta nélkül).

**FMP** (megvalósítva: T-06-10; valódi válaszokon ellenőrizve, 2026-12-19)
- Keresés: `search-symbol` + `search-name` (2 kérés, átfedés nélkül összefésülve; típus nincs). Napvégi ár: `quote`. Napi idősor: `historical-price-eod/full` (`from`/`to`). Osztalék: `dividends` (a nem igazított `dividend`). Kimutatások: `income-statement`, `balance-sheet-statement`, `cash-flow-statement` (`period=annual|quarter`; időszaktípusonként **3 kérés**).
- **Az ingyenes keret csak USA-jegyzést szolgál ki: más szimbólumra HTTP 402** (szöveges törzs) → `UNSUPPORTED`.
- **Az FMP a hiányzó adatot 0-val tölti ki:** AAPL FY2026 `interestExpense: 0`, a SEC-ben pedig nincs ilyen tény. Ezért a kimutatásban a pontosan 0 érték `null`.
- A pénznem írásmódja: `GBp` = penny (→ `GBX`), `ZAc`, `ILA` = nem támogatott alegység. A közös `toCurrencyCode` szándékosan nem nagybetűsít.
- A mérleg és a cash flow a felhasználó jóváhagyásával, 2 saját kulcsos kéréssel lekért AAPL-mintán, a SEC-kel összevetve készült (a `demo` kulcs HTTP 401-et ad).
  - **Az FMP a kiáramlásokat negatívan adja** (capex −9 041 M) → abszolút érték.
  - A `shortTermDebt` az FMP összesítése (kereskedelmi papír + a hosszú lejáratú hitel éven belüli része).
  - **Megbízhatatlan, ezért nincs leképezve:** az `incomeTaxesPaid` és az `interestPaid` (AAPL: 0, a SEC szerint 34 588 M, illetve nincs adat). Szintén kimarad a nettó `longTermNetDebtIssuance` és az `intangibleAssets` (a SEC-ben nem ellenőrizhető).

**Twelve Data** (megvalósítva: T-06-10)
- Keresés: `symbol_search` – MIC (szegmens-MIC is: XNGS → XNAS) és pénznem. Szolgáltatói szimbólum: `SYMBOL:MIC` (pl. `SAP:XETR`, `AAPL:XNGS`), mert a ticker tőzsdék között nem egyedi. Napvégi ár: `quote`. Napi idősor: `time_series` (`interval=1day`, `start_date`/`end_date`).
- A számok a Twelve Data saját kerekítésével jönnek (`"337.76001"`), az értéket így vesszük át.
- **A heti gyertya dátuma a hét első napja** (az AV-nál a hét utolsó kereskedési napja). A dátumkonvenció egységessége miatt a Twelve Data és az FMP csak napi idősort ad.
- A hibatörzs `{ code, message, status: "error" }`. A csomag-korlát („Grow or Venture plan”) → `UNSUPPORTED`.

**Frankfurter**
- v2 API, ECB és MNB szolgáltatóval; példa: `https://api.frankfurter.dev/v2/rate/EUR/HUF`. A pontos paraméterezés: https://frankfurter.dev/docs/ (a Phase 06-ban ellenőrizve).
- Megvalósítva (T-06-05): `GET /v2/rates?base=…&quotes=…&providers=ECB|MNB[&date=…]`. A forrás által nem közölt pénznemre (pl. XAU) és a forrás kezdete (1999) előtti napra **HTTP 200 + üres tömb** jön (→ `NOT_FOUND`); ismeretlen kódra HTTP 422 (→ `UNSUPPORTED`). Az alegységet (GBX) az adapter nem kérdezi le, azt a domain váltja át (P-14).
- Az ECB csak banki napokon frissít; hétvégén és ünnepnapon a legutóbbi banki nap árfolyama érvényes → `FX_RATE_FROM_PREVIOUS_DAY` jelölés.
- Konverziós végpont nincs: az átváltást a domain végzi (P-14).

## 4. MVP-kiválasztás (elfogadva 2026-12-19, ADR-0006; alapja a 6.1–6.2 próbaeredmény)

| Képesség | Elsődleges | Tartalék | Ha egyik sem ad adatot |
|---|---|---|---|
| Keresés | Helyi adatbázis → Twelve Data `symbol_search` (MIC + pénznem) + OpenFIGI (ISIN) | FMP keresés → Alpha Vantage `SYMBOL_SEARCH` | „Nincs találat” + ISIN-keresés javaslata |
| Azonosítás (ISIN, FIGI, MIC) | OpenFIGI | GLEIF (LEI) | Az azonosító mező üres („Nincs adat”) |
| Árfolyam + előzmény – USA | FMP (~5 év napi) | Twelve Data → Alpha Vantage | Hibaüzenet + utolsó tárolt adat a dátumával |
| Árfolyam + előzmény – nem USA | Alpha Vantage (napi 100 pont; a hosszú előzmény heti idősorból – ellenőrizve) | – (FMP és Twelve Data ingyen nem adja) | Mint fent |
| Árfolyam – nincs ingyenes forrás (pl. Budapest, Tokió) | – | – | „Nincs adat – ingyenes forrásból nem elérhető”; kézi záróár (D szint) a Phase 11-ben (FR-PF-11) |
| Fundamentumok – USA és 20-F-es külföldi cégek | SEC EDGAR | FMP (csak USA) → Alpha Vantage | „Nincs adat” |
| Fundamentumok – EU (éves, IFRS) | filings.xbrl.org (DE és IE nincs benne) | Alpha Vantage | „Nincs adat” |
| Fundamentumok – egyéb piac | FMP / Alpha Vantage (ha van) | – | „Nincs adat – a piac fundamentumai ingyenes forrásból nem elérhetők” |
| Osztalék | FMP (USA) | Alpha Vantage `DIVIDENDS` | „Nincs adat” |
| ETF-profil és holdings – USA ETF | Alpha Vantage `ETF_PROFILE` (ingyenes, ellenőrizve) | – (FMP ingyen nem adja) | Fájlimport javaslata |
| ETF – UCITS | Kibocsátói fájl importja (C) + kézi metaadat a KID-ből (D) | – | Figyelmeztetés (FR-ETF-09) |
| Devizaárfolyam | Frankfurter (`providers=ECB`) | Frankfurter (`providers=MNB`) | `CURRENCY_MISMATCH` – nincs átváltott érték |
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

### 6.1. Részeredmény – kulcs nélküli próbák (2026-12-19, T-06-01)

> Tényleges próbalekérések (curl, scratch mappa) és a hivatalos oldalak elolvasása. A kulcsos szolgáltatók (SEC User-Agenttel, FMP, Alpha Vantage, Twelve Data, OpenFIGI kulccsal) próbája még **NOT RUN**.

| Szolgáltató | Eredmény | Következmény a tervre |
|---|---|---|
| **Frankfurter** v2 | HTTP 200, 130–500 ms. `GET /v2/rates?base=EUR&quotes=HUF,USD&providers=ECB` → `[{date, base, quote, rate}]` tömb, a `rate` JSON-szám. Hétvégi `date` → az előző banki nap (12-13 → 12-11). Idősor: `from`/`to`. Ismeretlen pénznem → HTTP 422 `{status, message}`. | **`providers` nélkül az árfolyam több jegybank keveréke** (a válasz dátuma 12-20 volt) → az adapter mindig `providers=ECB` (tartalék: `MNB`) paramétert küld. Feltételek (docs, FAQ): nincs napi/havi kvóta, csak visszaélés elleni korlát; tárolás megengedett; az ECB-adatnál az ECB forrásként megjelölendő. |
| **OpenFIGI** (kulcs nélkül) | `/v3/mapping` HTTP 200: SAP ISIN → 263, VWCE ISIN → 179, OTP ISIN → 111 találat; `/v3/search` „SAP” → 100/oldal (SAP SE mellett Saputo is). | A tőzsdekód **Bloomberg `exchCode`** (pl. `GY` Xetra, `HB` Budapest, `LN` London, `US` összevont USA), nem MIC → megfeleltető seed-tábla kell. **Pénznemet nem ad** (megerősítve). Limit: mapping 25/perc (kulccsal 250/perc, 100 tétel), search 5/perc (kulccsal 20/perc); 429 + `retry-after`. A FIGI közkincs; a leíró adatok „AS IS”. |
| **GLEIF** | ISIN → LEI működik (SAP: `529900D6BF99LW9R2E68`); az OTP ISIN-re 0 találat. | CC0 licenc (megerősítve). ISIN → LEI nem mindig van → LEI-keresés név alapján is kellhet. |
| **filings.xbrl.org** | API HTTP 200; JSON:API. A bejelentések száma országonként: **DE = 0, IE = 0**, FR 1191, NL 658, IT 874, ES 734, AT 603, BE 709, FI 1169, DK 2267, SE 1841, PL 876, LU 266, GB 3008, NO 1199, CZ 29, HU 238. OTP 2025-ös éves jelentés megvan (xBRL-JSON, 10 MB, 668 tény, HUF, `decimals: -6`). | **A német (pl. SAP) és az ír kibocsátók nincsenek lefedve** → az EU-s 2. szint ezekre a piacokra csak aggregátorból (FMP / Alpha Vantage) teljesülhet. Az értékek JSON-számok; az időpont-tény (`period: 2026-01-01T00:00:00`) a fordulónap **végét** jelenti (2025-12-31). Feltételek: „nincs korlátozás a felhasználásra”; az API előzetes értesítés nélkül változhat; User-Agent kapcsolattartó e-maillel kérve; tömeges használathoz index-fájlok. |
| **Twelve Data** (feltételek) | Basic: 8 kredit/perc, 800/nap, 3 piac; nincs benne kimutatás, osztalék, profil; csak személyes/belső használat; az ingyenes adat kereskedelmi célra tilos; a tárolás a dokumentációban megadott ideig (ELLENŐRIZENDŐ). | Csak USA-árfolyam tartaléknak alkalmas (a terv szerint). |
| **Alpha Vantage** (feltételek) | 25 kérés/nap; `TIME_SERIES_DAILY` `full` és `TIME_SERIES_DAILY_ADJUSTED` **prémium**; a ToS PDF-ként érhető el, nem volt kiolvasható (ELLENŐRIZENDŐ). | Hosszú előzmény ingyen nem jön innen (csak 100 nap). |
| **FMP** (feltételek) | Az árazási és ToS oldal HTTP 403 → **ELLENŐRIZENDŐ** kulccsal végzett próbával. | – |

### 6.2. Eredmény – kulcsos próbák és lefedettségi mátrix (2026-12-19, T-06-01)

> Tényleges lekérések saját ingyenes kulcsokkal (ideiglenes szkript a scratch mappában; a kulcsok nem kerültek kimenetbe).
> Jelmagyarázat: **✔** működik ingyen · **✖** ingyenes keretben nem érhető el (HTTP 402 / „Grow plan” / üres válasz) · **–** nem próbáltuk (NOT RUN).

| Instrumentum | Keresés (MIC + pénznem) | Árfolyam | Előzmény | Fundamentumok | ETF-adat |
|---|---|---|---|---|---|
| **AAPL** (XNAS) | FMP ✔ (USD) · Twelve Data ✔ (`XNGS`, USD) · AV ✔ | FMP ✔ · Twelve Data ✔ | FMP ✔ 1255 napi pont (~5 év) | **SEC ✔** (US GAAP, 3,9 MB) · FMP ✔ (5 év) | – |
| **SAP** (XETR) | Twelve Data ✔ (`XETR`, EUR) · AV ✔ (`SAP.DEX`) · FMP csak NYSE (USD) | AV ✔ (`SAP.DEX`) · FMP ✖ · Twelve Data ✖ | AV ✔ napi 100 pont + **heti 1154 pont (2005-től)** | **SEC ✔** (20-F, `ifrs-full`, EUR; a Xetra-jegyzéshez a CIK a GLEIF hivatalos nevéből: 6.4) · AV ✔ csak az amerikai `SAP` tickerrel · filings.xbrl.org ✖ (DE = 0) · FMP ✖ | – |
| **OTP** (XBUD) | OpenFIGI ✔ (`HB`) · AV csak OTC (`OTPBF`, USD) | **Nincs ingyenes forrás** (AV `OTP.BUD` érvénytelen · FMP ✖) | Nincs | **filings.xbrl.org ✔** (ESEF, HUF, 2025) | – |
| **7203** (XTKS) | OpenFIGI ✔ (`JT`) | **Nincs ingyenes forrás** (AV `7203.TYO` üres · FMP ✖) | Nincs | – (SEC 20-F: NOT RUN) | – |
| **SPY** (ARCX) | FMP ✔ · AV ✔ | FMP ✔ · Twelve Data ✔ | FMP ✔ | – | **AV `ETF_PROFILE` ✔** (TER, nettó eszköz, szektorok, holdings) · FMP ✖ |
| **VWCE** (XETR) | AV ✔ (`VWCE.FRK`, `VWCE.AMS`, EUR) · OpenFIGI ✔ | AV (feltehetően, NOT RUN) · FMP ✖ | AV heti (NOT RUN) | – | Fájlimport (terv szerint) |
| **IWDA** (XAMS) | – | AV (feltehetően, NOT RUN) · FMP ✖ | – | – | Fájlimport |
| **CSPX** (XLON) | OpenFIGI ✔ (`LN`) | AV ✔ (`CSPX.LON`, a `GLOBAL_QUOTE` **pénznemet nem ad**) · FMP ✖ | – | – | Fájlimport |

**További tények:**

- **FMP ingyenes keret:** csak USA-jegyzések (ár, 5 év napi előzmény, kimutatás, osztalék). Nem USA-szimbólumra, ISIN-keresésre és ETF-végpontokra HTTP 402. A keresés (`search-symbol`, `search-name`) globális találatot ad pénznemmel. Az árazási oldal és a ToS továbbra is HTTP 403 (ELLENŐRIZENDŐ).
- **Twelve Data Basic:** a `symbol_search` globálisan ad **MIC-kódot és pénznemet** (pl. `XETR`, EUR; JSE: `ZAc`). Árfolyam csak USA-ra; nem USA-ra HTTP 404 „Grow or Venture plan”. Az árak szövegként érkeznek.
- **Alpha Vantage:** az 1 kérés/s-nál sűrűbb hívásra HTTP 200 + `Information` üzenet jön, és ez a napi 25-ös keretbe is beszámíthat. Az adapternek ezért ≥ 1 s szünetet kell tartania (az alkalmazásban 2 s, 6.3), és az `Information`/`Note` választ `RATE_LIMITED`-ként kell kezelnie. Érvénytelen szimbólumra `Error Message` jön; ismeretlen jegyzésre üres `Global Quote: {}`. A számok szövegként érkeznek; a hiányzó érték `"None"` szöveg (→ `null`). Az `ETF_PROFILE` és a `DIVIDENDS` ingyenes.
- **SEC EDGAR:** a User-Agenttel minden kérés HTTP 200, 280–660 ms. A `company_tickers_exchange.json` tőzsdét is ad (`Nasdaq`, `NYSE`). A 20-F-et beadó külföldi cégek (pl. SAP) `ifrs-full` taxonómiában, a beszámolási pénznemben szerepelnek → a SEC az EU 2. szint egy részét is lefedi.
- **OpenFIGI kulccsal:** működik (CSPX / `LN` → ETP).
- **Budapest (XBUD) és Tokió (XTKS):** a próbált ingyenes forrásokban **nincs árfolyam**.

### 6.3. Élő végponttól végpontig próba az alkalmazásban (2026-12-19/20, T-06-16)

> A 6.2 azt mutatja, **mit tud a szolgáltató**. Ez a fejezet azt, **mit kap ténylegesen az alkalmazás** a mostani
> láncokkal (élő módú dev szerver, helyi Supabase, a helyi E2E-felhasználó, ideiglenes Playwright-szkript a scratch
> mappában). Az eredmény a `data_update_logs` táblából és a megjelenített oldalakból származik (tény).

| Instrumentum | Keresés | Ár | Idősor | Osztalék | Kimutatás | Megjegyzés |
|---|---|---|---|---|---|---|
| **SAP** (XETR) | Twelve Data: 12 találat, mind pénznemmel (XETR EUR, XNYS USD, XBUD HUF …) | AV ✔ 187,20 EUR | napi: 1. próbán AV `RATE_LIMITED` (1,1 s-os köz) → javítás után ✔; heti ✔ 1154 pont (2005-től) | AV: nincs (`NOT_FOUND`) | **Nincs** (lásd lent) | Hozzáadás 61 s (a GLEIF/filings.xbrl.org lassúsága miatt) |
| **AAPL** (XNAS) | ISIN `US0378331005`: 16 találat (OpenFIGI + Twelve Data); 11 OpenFIGI-sor „pénznem ismeretlen” → nem adható hozzá | FMP ✔ 337,76 USD | FMP ✔ 1255 napi pont | FMP ✔ | **SEC ✔** 5 év (FY2022–2026; 2024, 2025 „módosítva”) | Hozzáadás 5 s |
| **OTP** (XBUD) | Twelve Data: 7 találat (OTP XBUD HUF …) | Nincs (várt: FR-PF-11 kézi ár) | Nincs | Nincs | **Nincs** (lásd lent) | „Nincs ár – ingyenes forrásból nem elérhető” |
| **SPY** (ARCX) | Twelve Data: 16 találat; ETF típus | FMP ✔ 727,39 USD | FMP ✔ 1255 napi pont | FMP ✔ | – (ETF) | Az ETF-profil tárolása a Phase 09-ben |

- **MOCK jelvény:** élő módban 0 (helyes). **Adatforrás-kártya:** a 8 szolgáltató mai felhasználása és utolsó hibája látszott
  (pl. Alpha Vantage 4 / 25, FMP 6 / 250, Twelve Data 7 / 800).
- **Kvótafelhasználás a két próbán** (`provider_quota_usage`, kvótaegység): Alpha Vantage 4 + 4 (két UTC-nap), FMP 6, Twelve Data 7, SEC 2, OpenFIGI 2, GLEIF 2, filings.xbrl.org 5 + 5.

**A próba által talált hibák (javítva, teszttel):**

1. **Alpha Vantage kérésköz:** az 1,1 s-os köz mellett a 2. kérés `Information` (≤ 1 kérés/s) választ kapott – a
   naplóidők szerint a fékező működött, a szolgáltatóhoz mégis sűrűbben érkeztek a kérések. A köz **2 s** (a T-06-01-ben
   bizonyítottan működő érték); a második próbán mind a 4 AV-kérés sikeres volt.
2. **filings.xbrl.org időkorlát:** az API élőben 9–13 s alatt válaszolt, a közös 10 s-os korlát rendszeresen `TIMEOUT`-ot adott
   (3 × 10 s ≈ 32 s várakozás). A lista- és az entitáskérés saját korlátja **20 s, 1 újrapróbálással** (a jelentésletöltésé
   továbbra is 30 s).
3. **Megszakított keresés hamis hibaként:** a tovább gépelés miatt megszakított keresés (`ABORTED`) „Szolgáltatói hiba”-ként
   került a naplóba és a Beállítások oldalra. A hívó által megszakított kérés **nem kerül a naplóba**, és a lánc megáll.
4. **pgTAP-teszt elszigeteltsége:** a `rls_market_data` egyik tesztje az összes instrumentumot számolta, ezért élő adattal
   elbukott; most csak a saját tesztsorait számolja.

**Ismert korlátok:** (a SAP és az OTP kimutatás-hiánya a 6.4-ben megoldva)

- **ISIN-keresés zaja:** az OpenFIGI pénznemet nem ad, ezért sok jegyzés „pénznem ismeretlen” (nem adható hozzá) – szándékos.
- **Lassú hozzáadás nem USA-részvénynél:** a filings.xbrl.org lassúsága miatt 30–60 s is lehet; a SAP-nál minden „Frissítés”
  megpróbálja (DE = 0 bejelentés mellett is).
- **Fixture-E2E és élő adat ütközik:** az `e2e/fixture-search.spec.ts` a helyi adatbázisból törli a Xetra SAP-ot (a saját tesztadatát),
  ami az élő próbán betöltött SAP-ot is törli.

### 6.4. Kibocsátói azonosítók ISIN-ből (2026-12-20, T-06-17, T-06-18, ADR-0017)

> Élő próba a valódi szolgáltatókkal (saját, utána leállított dev szerver). A tickerrel felvett SAP-ot és OTP-t
> ISIN-nel kerestük meg, és újra kiválasztottuk.

| Lépés | SAP (`DE0007164600`, Xetra) | OTP (`HU0000061726`, Budapest) |
|---|---|---|
| ISIN-es keresés | 14 találat; XETR EUR **ISIN-nel, hozzáadható** (OpenFIGI + Twelve Data) | 7 találat; XBUD HUF **ISIN-nel, hozzáadható** |
| LEI | GLEIF ISIN → `529900D6BF99LW9R2E68`, hivatalos név „SAP SE” | GLEIF ISIN: 0 → ISIN-ország (HU) + alapnév („OTP BANK”): 3 aktív szervezetből 1 egyezik → `529900W3MOO00A18X956` („OTP Bank Nyrt.”) |
| CIK | „SAP SE” → SEC `0001000184` (pontos, egyedi) | „OTP Bank Nyrt.” nincs a SEC-ben → nincs CIK (helyes) |
| Kimutatás | **SEC ✔** 2021–2025 (EUR, IFRS), pl. 2025: árbevétel 36,80 Mrd EUR | **filings.xbrl.org ✔** 2021–2025 (HUF); az árbevétel bankoknál „Nincs adat” (nincs ilyen sor) |
| Időtartam | Kiválasztás 8 s, „Frissítés” 11 s | Kiválasztás 46 s, „Frissítés” 109 s (a filings.xbrl.org lassú; egyszer hálózati hiba) |

**A próba által talált további hibák (javítva, teszttel):**

1. **SEC – kettős időszak:** a SAP 2017-es éve a SEC-adatban kétféle kezdőnappal szerepel (2017-01-01 és 2017-01-02).
   A két időszak azonos tárolási kulcsot kapott (típus + fordulónap), ezért a mentés mind a 10 évet eldobta
   („ON CONFLICT … cannot affect row a second time”). Most típusonként és fordulónaponként egy időszak marad
   (a több kitöltött sorral). Amíg a SAP-nak nem volt CIK-je, ez nem derülhetett ki.
2. **Csendes mentési hiba:** a frissítés adatbázishibánál „failed”-et adott naplóbejegyzés nélkül. Most egy JSON-sor
   kerül a szerver naplójába (`refresh_task_failed`, képesség, hiba neve).

### 6.5. Részvényfelosztások (2026-12-20, T-07-14, ADR-0019)

| Forrás | Eredmény (tény) |
|---|---|
| Alpha Vantage `SPLITS` | Demo kulccsal az IBM: `{ symbol, data: [{ effective_date, split_factor }] }`, a szorzó szövegként (`"2.0000"`); a 2021-es Kyndryl-leválás 1,046-os árigazításként szerepel. Ingyenes kulccsal élőben (az alkalmazás frissítésén át) AAPL: 4 esemény (2000 2:1, 2005 2:1, 2014 7:1, 2020 4:1) |
| FMP `stable/splits` | NOT RUN – a dokumentációs oldal 403-at adott; az ingyenes elérés ELLENŐRIZENDŐ |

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
| `SEC_USER_AGENT` | Igen (Phase 06) | pl. `EquityAnalyst <saját e-mail>` – a felhasználó tölti ki |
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
