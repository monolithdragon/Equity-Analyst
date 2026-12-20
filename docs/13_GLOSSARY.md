# 13 – Fogalomtár

Kezdőknek szóló magyarázatok. Ha egy dokumentumban ismeretlen szót találsz, itt keresd. A fogalmak ábécérendben vannak, két részre bontva.

## 1. Programozási és webes fogalmak

| Fogalom | Magyarázat |
|---|---|
| **ADR** (Architecture Decision Record) | Rövid dokumentum egy fontos technikai döntésről: mit döntöttünk, miért, és mik a következményei. Helye: `docs/adr/`. |
| **API** (Application Programming Interface) | Egy szolgáltatás „bejárata” programok számára. Például a SEC API-tól a program egy URL-en kéri le egy cég adatait, és JSON-t kap vissza. |
| **API-kulcs** | Jelszószerű azonosító, amellyel egy API felismeri, ki hívja. Titkos; a `.env.local` fájlban tároljuk. |
| **App Router** | A Next.js útvonalkezelése: az `src/app` mappa szerkezete határozza meg az oldalak URL-jét (pl. `src/app/(app)/portfolio/page.tsx` → `/portfolio`). |
| **async / await** | Aszinkron (időbe telő, pl. hálózati) művelet kezelése: az `await` megvárja az eredményt, közben a program nem fagy le. Csak `async` függvényben használható. |
| **Beágyazott layout** | Egy almappa `layout.tsx`-e, amely az alatta lévő összes oldal köré keretet ad. Példa: a `stocks/[instrumentId]/layout.tsx` a részvény fejlécét és füleit minden fül oldala körül megjeleníti. |
| **Build** | A forráskód átalakítása futtatható, optimalizált alkalmazássá (`npm run build`). |
| **Cache** | Gyorsítótár: a már lekért adat ideiglenes tárolása, hogy ne kelljen újra lekérni. |
| **Class (osztály)** | Objektumok „tervrajza” adatokkal és metódusokkal. A projekt főleg függvényeket és interfészeket használ, osztályt csak indokolt esetben (pl. hibatípusok). |
| **Client Component** | React-komponens, amely a böngészőben fut, és kezelheti a kattintást, a gépelést és az állapotot. A fájl elején `'use client'` jelzi. |
| **CLI** (Command Line Interface) | Parancssoros program, pl. `git`, `npm`, `npx supabase`. |
| **Commit** | A Gitben elmentett projektállapot (mentési pont) egy rövid üzenettel. |
| **Component (komponens)** | A felület újrafelhasználható építőeleme (pl. egy gomb vagy egy mutatókártya). Reactben egy függvény, amely megjelenítendő elemeket ad vissza. |
| **CSS** | A weboldal megjelenését (szín, méret, elrendezés) leíró nyelv. A projekt Tailwind CSS-t használ. |
| **Database (adatbázis)** | Tartós, rendezett adattár. Nálunk PostgreSQL a Supabase-en. |
| **Dependency (függőség)** | Más által írt programcsomag, amelyet a projekt használ (pl. `decimal.js`). A `package.json` sorolja fel. |
| **Dependency Injection (DI)** | A függőségeket kívülről kapja meg a kód (pl. egy use case paraméterként kapja az adatforrást), így tesztben könnyen helyettesíthető. Nálunk a `src/server/container.ts` rakja össze. |
| **Dinamikus útvonal** | Szögletes zárójeles mappanév (pl. `[instrumentId]`): az URL változó része, az oldal a `params`-ból kapja meg (Next.js 15+: `await params`). |
| **Diszkriminált unió (discriminated union)** | TypeScript-minta: egy típus több alakja, amelyeket egy közös mező különböztet meg, pl. `{ ok: true, value } \| { ok: false, reason }`. Az `ok` ellenőrzése után a fordító tudja, melyik ág érvényes (lásd `CalcResult`). |
| **Domain réteg** | A pénzügyi „szakmai” logika (képletek, szabályok), amely független a weboldaltól és az adatbázistól. |
| **E2E teszt** | Végponttól végpontig tartó teszt: egy robotböngésző (Playwright) végigkattintja az alkalmazást, mint egy felhasználó. |
| **Environment variable (környezeti változó)** | A programon kívül megadott beállítás (pl. API-kulcs). Fejlesztéskor a `.env.local` fájlban van. |
| **ESLint** | Program, amely a kódban hibákat és szabálysértéseket keres. |
| **Fallback** | Tartalék megoldás: ha az elsődleges adatforrás nem működik, a következőt próbáljuk. |
| **Fixture** | Rögzített tesztadat (pl. egy elmentett API-válasz), amellyel a teszt internet nélkül is fut. |
| **Function (függvény)** | Névvel ellátott kódrészlet, amely bemenetet kap, és eredményt ad vissza. Például `grossMargin(grossProfit, revenue)`. |
| **Git** | Verziókezelő: nyilvántartja a fájlok változásait, és lehetővé teszi a visszalépést. |
| **Hook (React)** | `use`-zal kezdődő React-függvény (pl. `useState`, `useQuery`), amellyel egy komponens állapotot vagy adatlekérést kezel. |
| **HTML** | A weboldal szerkezetét leíró jelölőnyelv (címsor, bekezdés, táblázat). |
| **HTTP / HTTPS** | A böngésző és a szerver közötti kommunikáció szabálya. A HTTPS titkosított. Fontos státuszkódok: 200 OK, 401 nincs bejelentkezve, 404 nem található, 429 túl sok kérés, 500 szerverhiba. |
| **Interface (interfész)** | TypeScriptben egy „szerződés”: leírja, milyen mezői vagy függvényei vannak egy objektumnak, megvalósítás nélkül. Az adatforrás-portok interfészek. |
| **Kompozíciós gyökér** | Az egyetlen hely, ahol eldől, melyik port melyik konkrét adapterrel működik: `src/server/container.ts`. |
| **JSON** | Szöveges adatformátum (`{"ticker": "AAPL", "price": "190.12"}`); a legtöbb API ezt használja. |
| **JSX / TSX** | HTML-szerű szintaxis JavaScript/TypeScript fájlban, amellyel a React-komponensek a felületet írják le. |
| **Lefedettség (coverage)** | Megmutatja, a kód sorainak és elágazásainak hány százalékát futtatták le a tesztek. A pénzügyi motornál a küszöb 95% sor / 90% ág (`npm run test:coverage`). |
| **Lint** | Statikus kódellenőrzés (a kód futtatása nélkül). |
| **Képletregiszter** | A `src/domain/formulas/registry.ts`: mind a 106 képlet azonosítója, magyar neve, leírása, képlete, mértékegysége és kódhelye egy listában. |
| **Márkázott típus (branded type)** | Olyan TypeScript-típus, amely futáskor sima szöveg, de a fordító megkülönbözteti, pl. `CurrencyCode`: csak ellenőrző függvényen (`currencyCode('HUF')`) át állítható elő, így tetszőleges szöveg nem kerülhet véletlenül pénznem helyére. |
| **Migration (migráció)** | Az adatbázis szerkezetének verziózott módosítása SQL-fájlban (`supabase/migrations/`). |
| **Mock / DEMO** | Bemutató vagy helyettesítő adat. A felületen mindig jelölni kell. |
| **Newton–Raphson és felezéses módszer** | Két iteratív (lépésenként közelítő) egyenletmegoldó. A Newton gyors, de el is szállhat; ilyenkor a felezés (az intervallum ismételt megfelezése) a biztos tartalék. Az XIRR (P-11) így számol. |
| **Next.js** | React-alapú webframework: útvonalkezelés, szerveroldali futtatás, build. |
| **Node.js** | Program, amely a gépen (nem a böngészőben) futtat JavaScriptet. |
| **npm / npx** | Az `npm` a Node.js csomagkezelője (csomagok telepítése, szkriptek futtatása); az `npx` egy csomag parancsát futtatja telepítés nélkül vagy a projektből. |
| **Nyílt átirányítás (open redirect)** | Biztonsági hiba: ha a bejelentkezés utáni cél (`/login?next=…`) ellenőrzés nélkül bármilyen címre mutathatna, egy támadó a saját oldalára terelhetné a felhasználót. Ezért csak saját, `/`-rel kezdődő útvonal fogadható el (`src/lib/auth/paths.ts`). |
| **Popover** | Kattintásra megjelenő kis információs ablak (pl. a mutatók ⓘ súgója); Esc vagy kattintás máshova zárja. |
| **Port (architektúra)** | Az `application` rétegben definiált interfész, amelyet az `infrastructure` réteg valósít meg (pl. `MarketDataProvider`). |
| **pgTAP** | Tesztelési keretrendszer SQL-hez: az adatbázisban fut, pl. ellenőrzi, hogy az RLS miatt B felhasználó nem látja A adatait. Futtatás: `npm run test:db`. |
| **Props** | Egy React-komponens bemeneti paraméterei (pl. `<MetricCard title="P/E" value="20" />`). |
| **Proxy (Next.js 16)** | A `src/proxy.ts` fájl kódja minden kérés előtt lefut: frissíti a bejelentkezést és átirányít a védett oldalakról. (A korábbi neve: middleware.) |
| **Rate limit** | Korlát arra, hogy egy időszakban hány kérés küldhető (pl. napi 25). |
| **React** | Könyvtár a felhasználói felület komponensekből való felépítéséhez. |
| **Refactor** | A kód átszervezése a működés megváltoztatása nélkül. |
| **Repository (adattár-minta)** | Az adatbázis-műveleteket egy helyre gyűjtő modul (pl. `portfolio-repository.ts`), hogy a többi kód ne SQL-lel dolgozzon. |
| **Route Handler** | Next.js-fájl (`route.ts`), amely JSON-t ad vissza egy URL-en – a mi saját API-végpontunk. |
| **RLS** (Row Level Security) | Az adatbázis sorszintű jogosultsága: minden felhasználó csak a saját sorait látja. |
| **Schema (séma)** | Az adat szerkezetének leírása. A Zod-séma futás közben ellenőrzi, hogy az adat megfelel-e ennek. |
| **Seed** | Kezdő adatok betöltése az adatbázisba. Nálunk a `supabase/seed.sql` csak helyi tesztadatot tartalmaz; az élesben is szükséges referenciaadat a migrációkban van (ADR-0014). |
| **Server Action** | Szerveren futó függvény, amelyet egy űrlap közvetlenül meghívhat (pl. tranzakció mentése). |
| **Server Component** | A szerveren futó React-komponens: biztonságosan elérheti az adatbázist és a titkokat, a böngészőbe csak a kész HTML megy. A Next.js App Routerben ez az alapértelmezés. |
| **SQL** | Az adatbázisok lekérdezőnyelve (`select * from portfolios where …`). |
| **Security definer** | Olyan adatbázis-függvény, amely a létrehozója (nem a hívója) jogaival fut. Óvatosan kell használni: üres `search_path`-szal és visszavont futtatási joggal (pl. `handle_new_user()`). |
| **State (állapot)** | Egy komponens változó adata (pl. a keresőmező tartalma), amelynek változásakor a felület frissül. |
| **Supabase** | Felhőszolgáltatás: PostgreSQL-adatbázis, bejelentkezés és API egy helyen. |
| **Táblázatvezérelt teszt** | Egy teszt sok bemenet–elvárt eredmény párral (`it.each([...])`), így egy képlet sok esete egy helyen olvasható. |
| **TDD** (Test-Driven Development) | Teszt-először fejlesztés: előbb a (bukó) teszt, aztán a kód, amely zöldre váltja. |
| **Tailwind CSS** | CSS-keretrendszer, amely kis, kész osztályokat ad (pl. `p-4`, `text-sm`) közvetlenül a HTML-elemeken. |
| **TanStack Query** | Kliensoldali könyvtár az adatlekérések gyorsítótárazására, újrapróbálására és frissítésére. |
| **Terminal (terminál)** | Szöveges parancssori ablak; nálunk PowerShell. |
| **Tulajdonságteszt** | Általános szabály ellenőrzése sok esetre, pl. „a diszkontráta növelésével a DCF-érték mindig csökken”. |
| **Tűrés (tolerance)** | A megengedett eltérés két szám között (nálunk relatív 1e-9), ha a pontos szöveges egyezés nem várható (pl. tört kitevőjű hatványnál). |
| **TypeScript** | Típusokkal bővített JavaScript: már a futtatás előtt jelzi, ha pl. szöveget adunk át szám helyett. |
| **Unit teszt** | Egyetlen kis egység (pl. egy képlet) automatikus ellenőrzése. |
| **Use case** | Egy felhasználói művelet üzleti lépéssora (pl. „instrumentum frissítése”) az `application` rétegben. |
| **Validation (validálás)** | Annak ellenőrzése, hogy egy adat megfelel-e a szabályoknak. |
| **Vercel** | Hosting-szolgáltató, amely a Next.js-alkalmazást az interneten futtatja. |
| **View model** | A megjelenítéshez előkészített, „buta” adatcsomag: a komponens csak kiírja, nem számol. A részvényoldalé: `src/application/dto/stock-analysis-view-model.ts`. |
| **Zod** | TypeScript-könyvtár sémák leírására és futásidejű validálására. |

## 2. Pénzügyi fogalmak

| Fogalom | Magyarázat |
|---|---|
| **ACC / DIST ETF** | Felhalmozó (Accumulating): az osztalékot az alap újrabefektetik. Osztalékfizető (Distributing): az osztalékot kifizeti. |
| **AUM** (Assets Under Management) | Az alap kezelt vagyona. |
| **Balance Sheet (mérleg)** | Egy adott napi állapot: eszközök = kötelezettségek + saját tőke. |
| **Benchmark** | Viszonyítási index, amelyet egy ETF követ (pl. MSCI World). |
| **Béta** | A részvény piaci mozgásokra való érzékenysége (1 = a piaccal együtt mozog). |
| **CAGR** | Átlagos éves (kamatos) növekedési ráta egy időszakra. |
| **CapEx** | Beruházási kiadás tárgyi eszközökre (gépek, épületek). |
| **Cash Flow Statement** | Pénzáram-kimutatás: működési, befektetési és finanszírozási pénzmozgások. |
| **DCF** (Discounted Cash Flow) | Értékelési módszer: a jövőbeli pénzáramokat jelenértékre diszkontálja. |
| **Diszkontráta** | Az az elvárt hozam, amellyel a jövőbeli pénzt jelenértékre számoljuk (WACC vagy a saját tőke költsége). |
| **Diverzifikáció** | A kockázat megosztása sok különböző befektetés között. |
| **Drawdown** | Visszaesés az előző csúcsértékhez képest; a Maximum Drawdown a legnagyobb ilyen esés. |
| **Economic Moat** | Tartós versenyelőny („várárok”), amely megvédi a vállalat nyereségét. |
| **EBIT / EBITDA** | Kamat és adó előtti eredmény / plusz értékcsökkenés és amortizáció. |
| **Enterprise Value (EV)** | Vállalatérték: piaci kapitalizáció + adósság − pénzeszköz (+ kisebbségi részesedés, elsőbbségi tőke). |
| **EPS** (Basic / Diluted) | Egy részvényre jutó eredmény; a hígított (diluted) változat a potenciális új részvényeket is számításba veszi. |
| **ESEF** | Európai egységes elektronikus jelentésformátum: az EU-ban jegyzett cégek éves jelentése géppel olvasható formában. |
| **ETF** | Tőzsdén kereskedett alap, amely általában egy indexet követ. |
| **Évesített hozam** | Egy több éves időszak hozama egy évre átszámítva (`(1 + teljes hozam)^(1/év) − 1`): mennyit hozott volna évente egyenletes ütemben. |
| **FCF / FCFF / FCFE** | Szabad pénzáram. Az egyszerűsített FCF = működési cash flow − CapEx. Az FCFF a vállalat összes finanszírozójának, az FCFE csak a részvényeseknek jutó szabad pénzáram. |
| **FIFO** | „First In, First Out”: eladáskor a legkorábban vett darabok számítanak eladottnak. |
| **Float** | A szabadon kereskedhető részvények száma. |
| **GBX** | Brit penny (a font 1/100-a); a londoni tőzsdén sok papírt pennyben jegyeznek. |
| **Gordon-modell** | A Terminal Value képlete állandó örökös növekedés mellett; csak akkor érvényes, ha a diszkontráta nagyobb a növekedési rátánál. |
| **Hedged / Unhedged** | Devizafedezett vagy fedezetlen ETF. |
| **Holdings** | Az ETF-ben lévő értékpapírok listája a súlyukkal. |
| **Income Statement (eredménykimutatás)** | Egy időszak bevételei, költségei és eredménye. |
| **ISIN** | Nemzetközi értékpapír-azonosító (pl. `IE00BK5BQT80`). |
| **Lefedettségi szint** | Mennyi adat érhető el egy részvényhez: 1 = hivatalos éves és negyedéves kimutatás, 2 = részleges (pl. csak éves), 3 = csak árfolyam és alapadat. |
| **Margin of Safety** | Biztonsági sáv: mennyivel van az ár a becsült belső érték alatt. |
| **Market Cap** | Piaci kapitalizáció: árfolyam × forgalomban lévő részvények száma. |
| **MIC** | Tőzsdeazonító kód (ISO 10383), pl. `XNAS` (Nasdaq), `XETR` (Xetra), `XBUD` (Budapesti Értéktőzsde). |
| **Net Debt / Net Cash** | Nettó adósság (adósság − pénzeszköz), illetve ennek ellentettje. |
| **NOPAT** | Adózott üzemi eredmény: EBIT × (1 − adókulcs). |
| **P/E, P/S, P/B, P/FCF** | Árfolyam viszonyítva az eredményhez, az árbevételhez, a könyv szerinti értékhez és a szabad pénzáramhoz. |
| **PEG** | A P/E és a várható EPS-növekedés aránya. |
| **Replikáció** | Hogyan követi az ETF az indexet: fizikai (teljes vagy mintavételes) vagy szintetikus (swap). |
| **Részvényfelosztás (split) és igazítás** | Felosztáskor a cég részvényei több darabra oszlanak (pl. 4:1 → egy részvényből négy), az ár és az egy részvényre jutó eredmény arányosan csökken. Az összevethetőséghez a korábbi EPS-t, részvényszámot és árat a felosztásra „igazítjuk” (X-16). |
| **ROE / ROA / ROIC** | A saját tőke, az eszközök, illetve a befektetett tőke megtérülése. |
| **TER** | Teljes költségmutató: az alap éves működési költsége a vagyon százalékában. |
| **Terminal Value** | Az előrejelzési időszak utáni összes pénzáram értéke egy összegben. |
| **Tracking Difference / Error** | Az ETF és az index hozamának különbsége, illetve e különbség ingadozása. |
| **TTM** | Utolsó 12 hónap (Trailing Twelve Months). |
| **TWR / MWR / XIRR** | Idősúlyozott hozam (kiszűri a befizetések hatását), pénzsúlyozott hozam (a befizetések időzítését is figyelembe veszi), illetve ennek dátumalapú számítása. |
| **UCITS** | Az EU befektetési alapokra vonatkozó szabályozási kerete; az EU-s magánbefektetők jellemzően UCITS ETF-et vásárolhatnak. |
| **Volatilitás** | A hozamok ingadozása (évesített szórás). |
| **WACC** | Súlyozott átlagos tőkeköltség: a saját tőke és az adósság költségének súlyozott átlaga. |
| **YTD** | Év elejétől (Year To Date): az előző év utolsó napjától máig tartó időszak. |
