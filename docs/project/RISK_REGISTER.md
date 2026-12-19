# Kockázatnyilvántartás

| Mező | Érték |
|---|---|
| Utolsó frissítés | 2026-12-19 |
| Skála | Valószínűség és hatás: Alacsony (A) · Közepes (K) · Magas (M) |
| Felülvizsgálat | Minden fázis végén és negyedévente |

| ID | Kockázat | Valószínűség | Hatás | Enyhítés (megelőzés) | Helyreállítás (ha bekövetkezik) | Fázis | Státusz |
|---|---|---|---|---|---|---|---|
| R-01 | Az ingyenes API-keretek szűkülnek, vagy a feltételek megváltoznak | M | M | Adapter-architektúra fallback-lánccal; negyedéves ToS-felülvizsgálat; cache és TTL | Szolgáltató letiltása (`is_enabled`), tartalék vagy új adapter; szükség esetén fizetős forrás (a felhasználó döntésével) | 06, 13 | Nyitott |
| R-02 | Egyenetlen globális lefedettség (főleg a nem USA/EU fundamentumoknál) | M | K | Lefedettségi szintek, „Nincs adat” jelölés, ESEF-forrás az EU-hoz | A felhasználó tájékoztatása az instrumentumoldalon; post-MVP fizetős forrás | 06 | Nyitott |
| R-03 | UCITS ETF-ekhez nincs ingyenes holdings API | M | K | Hivatalos kibocsátói fájlimport (felhasználói döntés) | Generikus oszlop-megfeleltetés új formátumokhoz | 09 | Elfogadva |
| R-04 | Pénzügyi képlethiba félrevezető eredményt ad | K | M | Decimal.js, előre kiszámolt és független eszközzel ellenőrzött tesztértékek, 95%-os domain-lefedettség, valós jelentésekkel való összevetés (Phase 12) | Hibajavítás reprodukáló teszttel; a hibás elemzés újraszámolása | 05, 12 | Nyitott |
| R-05 | Az AI kitalál adatot (hallucináció) | M | M | Csak kiszámolt pillanatkép; Zod + tényvalidátor; szabályalapú tartalék; kötelező figyelmeztetés | A válasz elutasítása, szabályalapú elemzés | 10 | Nyitott |
| R-06 | Szolgáltatók közti adateltérések (pl. eltérő bevételdefiníció) | M | K | Mezőnkénti provenance, a forrás megjelenítése, egyértelmű prioritási sorrend | Az eltérés jelzése; forrásváltás | 06, 07 | Nyitott |
| R-07 | API-kulcs kiszivárog (Git, napló, kliens) | A | M | `.gitignore`, `server-only`, env-validálás értékkiírás nélkül, Claude Code deny-szabályok, historykeresés feltöltés előtt | Azonnali kulcsvisszavonás és -csere, újratelepítés | 01–13 | Nyitott |
| R-08 | Jogosulatlan hozzáférés a portfólióadatokhoz | A | M | RLS minden táblán, összetett FK, regisztráció kikapcsolva, pgTAP RLS-tesztek | Munkamenetek visszavonása, jelszócsere, naplóelemzés | 04, 11, 13 | Nyitott |
| R-09 | A Supabase Free projekt inaktivitás miatt szüneteltetésre kerül | K | A | A napi cron adatbázis-aktivitást ad; mentések | Visszaállítás a Studióból (1 éven belül) | 13 | Nyitott |
| R-10 | TypeScript 7 / eszközlánc-inkompatibilitás | A | K | TS 6.0.3 rögzítése (ADR-0003); pontos verziók | Visszaállás a rögzített verzióra a `package-lock.json` alapján | 01 | Elfogadva |
| R-11 | A projekt mérete egy kezdő fejlesztőnek túl nagy | M | M | Szigorú fázisolás, kis feladatok, részletes dokumentáció, fázisonkénti megállás | Hatókör szűkítése (post-MVP-re halasztás) a felhasználó döntésével | mind | Nyitott |
| R-12 | Lebegőpontos pontosságvesztés a DB → JS határon (PostgREST numeric → JSON-szám) | K | K | `::text` castolás a repository-kban (szabály: `.claude/rules/40-database.md`) | Javítás + regressziós teszt | 04, 06 | Nyitott |
| R-13 | A Vercel Hobby feltételei (nem kereskedelmi használat) sérülnek a felhasználási kör változásával | A | K | Személyes használat rögzítve; a felhasználási kör változásakor ADR | Pro csomagra váltás vagy más hosting | 13 | Nyitott |
| R-14 | Kibocsátói fájlformátum változik | M | A | Fixture-alapú parsertesztek, generikus megfeleltetés | Parser frissítése | 09 | Nyitott |
| R-15 | Devizaárfolyam hiányzik egy ritka devizára (az ECB nem közli) | K | K | MNB-szolgáltató tartalékként; „Nincs átváltott érték” jelzés | Kézi árfolyam-bevitel lehetősége (post-MVP) | 06, 11 | Nyitott |
| R-16 | Az AI-szolgáltató ingyenes kérései tanításra kerülnek felhasználásra | K | K | Személyes adat csak engedéllyel, relatív formában; a feltételek jelzése a beállításokban | Szolgáltatóváltás; az engedély visszavonása | 10 | Nyitott |
