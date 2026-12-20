# Changelog

A formátum a [Keep a Changelog](https://keepachangelog.com/hu/1.1.0/) ajánlását, a verziózás a [Semantic Versioning](https://semver.org/lang/hu/) szabályait követi.

## [Unreleased]

## [0.5.0] – 2026-12-20

A Phase 00–07 eredménye: részvényelemzés valós adatokkal (mérföldkő). A korábbi `0.3.0` (Phase 03–05) nem kapott külön kiadási bejegyzést; tartalma ebben a szakaszban szerepel.

### Hozzáadva
- Phase 00: teljes projektdokumentáció (követelmények, architektúra, adatbázis, képletgyűjtemény, adatforrások, AI, UI/UX, tesztelés, biztonság, élesítés, fogalomtár), 10 ADR, 14 fázisdokumentum, projektállapot-dokumentumok.
- Claude Code-projektbeállítások és -szabályok.
- Phase 01: üres Next.js 16.5.3 alkalmazásváz (TypeScript 6.0.3, Tailwind CSS 4.3.5, ESLint 9.39.5, Prettier), pontos függőségverziók, `.env.example`.
- Phase 02: magyar nyelvű alkalmazásváz oldalsávval és 7 oldallal (Áttekintés, Részvények, ETF-ek, Portfólió, Figyelőlista, Összehasonlítás, Beállítások) „DEMO – nem valós adat” jelöléssel; magyar 404-, hiba- és betöltési oldal; magyar szám-, százalék-, pénz-, rövidített szám- és dátumformázók; Vitest- és Playwright-tesztkeret.
- Phase 03: egységes design system világos, sötét és rendszer témával (témaválasztó a felső sávban és a Beállításokban); új oldalkeret ikonos oldalsávval, aktív menüpont-jelöléssel, mobilmenüvel és „Ugrás a tartalomra” linkkel; DEMO áttekintő oldal portfólióérték-grafikonnal (táblázatnézettel), KPI-kártyákkal, legjobb/legrosszabb pozíciókkal és figyelmeztetésekkel; a hiányzó adat „—”, a nem értelmezhető érték „N/É” jelöléssel jelenik meg.

- Phase 04: bejelentkezés e-mail-címmel és jelszóval (`/login`), védett oldalak (bejelentkezés nélkül a bejelentkezési oldalra irányít, majd visszavisz a kért oldalra), kijelentkezés a felső sáv felhasználói menüjéből; felhasználói profil és pénznemtábla a helyi adatbázisban, sorszintű jogosultsággal. Nyilvános regisztráció nincs.
- Phase 05: a pénzügyi számítómotor (belső komponens, a felületen a Phase 07-től jelenik meg): 106 mutató és képlet részvényekre, ETF-ekre és portfólióra (pl. P/E, ROIC, FCF, CAGR, drawdown, TER-hatás, TWR, XIRR), DCF-értékelés szenzitivitási táblával és Bear/Base/Bull szcenáriókkal, devizaátváltás, TTM-számítás. A hiányzó vagy nem értelmezhető adat okkal jelölt eredményt ad, soha nem 0-t.
- Phase 06: globális instrumentumkereső a felső sávban (`Ctrl+K` / `⌘K`). Ticker, név vagy ISIN alapján keres, a már hozzáadott és a szolgáltatói találatokat külön mutatja, minden tőzsdei jegyzést külön, tőzsdével és pénznemmel; pénznem nélküli találat nem adható hozzá. Egy találat hozzáadásakor az adatok (ár, idősor, osztalék, kimutatás) automatikusan letöltődnek, és megnyílik az instrumentum összefoglaló oldala (jegyzések árral és forrással, éves kimutatások fő sorai, „Frissítés” gomb). Fixture mód (`DATA_PROVIDER_MODE=fixture`): az alkalmazás internet és kvóta nélkül, rögzített valódi szolgáltatói válaszokkal fut, „MOCK – tesztadat” jelöléssel (csak helyi adatbázissal). Beállítások → „Adatforrások”: szolgáltatónként beállítva / nincs kulcs, a mai kvótafelhasználás a napi kerethez képest (figyelmeztetéssel 80% felett), az utolsó sikeres lekérés és az utolsó hiba (a kulcsok értéke nem jelenik meg). Valódi szolgáltatókkal kipróbálva: USA-részvényre és -ETF-re ár, 5 év napi előzmény, osztalék és SEC-kimutatás; nem USA-részvényre ár és hosszú heti előzmény (Alpha Vantage). ISIN-nel keresve a nem USA-részvények (pl. SAP a Xetrán, OTP Budapesten) is kapnak éves kimutatást (SEC 20-F, illetve ESEF); a tickerrel már felvett jegyzés ISIN-es kereséssel és újbóli kiválasztással utólag kiegészíthető. Budapesti és tokiói árfolyam ingyenes forrásból nincs.
- Phase 07: teljes részvényelemző oldal tíz füllel (Áttekintés, Pénzügyi kimutatások, Növekedés, Profitabilitás, Mérleg, Cash flow, Értékeltség; a DCF, a Minőségi elemzés és az AI-elemzés fül a megjelölt fázisig helyőrző). A fejléc az árat, a napi változást, a lefedettségi szintet, az adat frissességét és – eltérő kimutatás-pénznemnél – a devizaátváltást jelzi; elavult árnál figyelmeztet. Az Áttekintésen árfolyamgrafikon 1 hónaptól a teljes idősorig (csak az elérhető időszakok választhatók), időszaki és évesített hozammal, valamint alapadat-kártyák (piaci kapitalizáció, vállalatérték, 52 hetes sáv, EPS, osztalék …). A kimutatás-fülek éves / negyedéves / TTM nézetben, táblázattal és grafikonnal; a növekedés előjeles, nem pozitív kiinduló értéknél szöveggel („Fordulat”). Az Értékeltség fül a P/E, P/FCF, P/S, P/B, EV/EBITDA, PEG, FCF- és osztalékhozam mutatókat mutatja; negatív EPS mellett a P/E „N/É” az okkal. Minden mutatónál egy kattintással megnézhető a képlet, a ténylegesen felhasznált bemenetek és a forrás (szolgáltató, minőség, dátum, bejelentés, forrássor). A részvényfelosztás előtti EPS, részvényszám és árfolyam automatikusan igazítva (pl. Apple 2020-as 4:1 felosztása). A Részvények oldal az elemzett részvényeket és a legutóbb megnyitottakat listázza. A hiányzó adat mindenhol „—”, az okkal.

### Tervezett mérföldkövek
- `0.1.0` – Phase 03 vége: működő váz, design system, DEMO dashboard.
- `0.5.0` – Phase 07 vége: részvényelemzés valós adatokkal.
- `0.9.0` – Phase 11 vége: MVP funkcionálisan teljes.
- `1.0.0` – Phase 13 vége: éles telepítés.
