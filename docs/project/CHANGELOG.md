# Changelog

A formátum a [Keep a Changelog](https://keepachangelog.com/hu/1.1.0/) ajánlását, a verziózás a [Semantic Versioning](https://semver.org/lang/hu/) szabályait követi.

## [Unreleased]

### Hozzáadva
- Phase 00: teljes projektdokumentáció (követelmények, architektúra, adatbázis, képletgyűjtemény, adatforrások, AI, UI/UX, tesztelés, biztonság, élesítés, fogalomtár), 10 ADR, 14 fázisdokumentum, projektállapot-dokumentumok.
- Claude Code-projektbeállítások és -szabályok.
- Phase 01: üres Next.js 16.5.3 alkalmazásváz (TypeScript 6.0.3, Tailwind CSS 4.3.5, ESLint 9.39.5, Prettier), pontos függőségverziók, `.env.example`.
- Phase 02: magyar nyelvű alkalmazásváz oldalsávval és 7 oldallal (Áttekintés, Részvények, ETF-ek, Portfólió, Figyelőlista, Összehasonlítás, Beállítások) „DEMO – nem valós adat” jelöléssel; magyar 404-, hiba- és betöltési oldal; magyar szám-, százalék-, pénz-, rövidített szám- és dátumformázók; Vitest- és Playwright-tesztkeret.

### Tervezett mérföldkövek
- `0.1.0` – Phase 03 vége: működő váz, design system, DEMO dashboard.
- `0.5.0` – Phase 07 vége: részvényelemzés valós adatokkal.
- `0.9.0` – Phase 11 vége: MVP funkcionálisan teljes.
- `1.0.0` – Phase 13 vége: éles telepítés.
