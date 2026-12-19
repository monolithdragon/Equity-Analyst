# Changelog

A formátum a [Keep a Changelog](https://keepachangelog.com/hu/1.1.0/) ajánlását, a verziózás a [Semantic Versioning](https://semver.org/lang/hu/) szabályait követi.

## [Unreleased]

### Hozzáadva
- Phase 00: teljes projektdokumentáció (követelmények, architektúra, adatbázis, képletgyűjtemény, adatforrások, AI, UI/UX, tesztelés, biztonság, élesítés, fogalomtár), 10 ADR, 14 fázisdokumentum, projektállapot-dokumentumok.
- Claude Code-projektbeállítások és -szabályok.
- Phase 01: üres Next.js 16.5.3 alkalmazásváz (TypeScript 6.0.3, Tailwind CSS 4.3.5, ESLint 9.39.5, Prettier), pontos függőségverziók, `.env.example`.
- Phase 02: magyar nyelvű alkalmazásváz oldalsávval és 7 oldallal (Áttekintés, Részvények, ETF-ek, Portfólió, Figyelőlista, Összehasonlítás, Beállítások) „DEMO – nem valós adat” jelöléssel; magyar 404-, hiba- és betöltési oldal; magyar szám-, százalék-, pénz-, rövidített szám- és dátumformázók; Vitest- és Playwright-tesztkeret.
- Phase 03: egységes design system világos, sötét és rendszer témával (témaválasztó a felső sávban és a Beállításokban); új oldalkeret ikonos oldalsávval, aktív menüpont-jelöléssel, mobilmenüvel és „Ugrás a tartalomra” linkkel; DEMO áttekintő oldal portfólióérték-grafikonnal (táblázatnézettel), KPI-kártyákkal, legjobb/legrosszabb pozíciókkal és figyelmeztetésekkel; a hiányzó adat „—”, a nem értelmezhető érték „N/É” jelöléssel jelenik meg.

- Phase 04: bejelentkezés e-mail-címmel és jelszóval (`/login`), védett oldalak (bejelentkezés nélkül a bejelentkezési oldalra irányít, majd visszavisz a kért oldalra), kijelentkezés a felső sáv felhasználói menüjéből; felhasználói profil és pénznemtábla a helyi adatbázisban, sorszintű jogosultsággal. Nyilvános regisztráció nincs.
- Phase 05: a pénzügyi számítómotor (belső komponens, a felületen a Phase 07-től jelenik meg): 106 mutató és képlet részvényekre, ETF-ekre és portfólióra (pl. P/E, ROIC, FCF, CAGR, drawdown, TER-hatás, TWR, XIRR), DCF-értékelés szenzitivitási táblával és Bear/Base/Bull szcenáriókkal, devizaátváltás, TTM-számítás. A hiányzó vagy nem értelmezhető adat okkal jelölt eredményt ad, soha nem 0-t.

### Tervezett mérföldkövek
- `0.1.0` – Phase 03 vége: működő váz, design system, DEMO dashboard.
- `0.5.0` – Phase 07 vége: részvényelemzés valós adatokkal.
- `0.9.0` – Phase 11 vége: MVP funkcionálisan teljes.
- `1.0.0` – Phase 13 vége: éles telepítés.
