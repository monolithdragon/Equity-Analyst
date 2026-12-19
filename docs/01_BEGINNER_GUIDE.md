# 01 – Kezdő útmutató: hogyan kövesd ezt a projektet

Ez a dokumentum azoknak szól, akik még soha nem programoztak. Elmagyarázza, **hogyan használd a dokumentációt**,
**hogyan dolgozz egy fejlesztési fázison**, és **mit jelentenek a leggyakoribb fogalmak**. A részletes fogalommagyarázatok
a [13_GLOSSARY.md](13_GLOSSARY.md) fogalomtárban vannak.

---

## 1. Mit fogunk építeni? (egy mondatban)

Egy weboldalt, amely a te számítógépeden (később az interneten) fut, és pénzügyi adatokat tölt le, számol ki és jelenít meg részvényekről, ETF-ekről és a saját portfóliódról.

## 2. Hogyan működik egy webalkalmazás? (nagyon egyszerűen)

```text
 ┌────────────┐      kérés (HTTP)       ┌──────────────────┐     lekérdezés     ┌──────────────┐
 │  Böngésző  │ ──────────────────────► │  Next.js szerver │ ─────────────────► │   Supabase   │
 │ (Chrome,   │ ◄────────────────────── │  (a mi kódunk)   │ ◄───────────────── │ (adatbázis)  │
 │  Edge…)    │     válasz (HTML/JSON)  └────────┬─────────┘                    └──────────────┘
 └────────────┘                                  │ kérés kulccsal
                                                 ▼
                                       ┌──────────────────────┐
                                       │ Külső adatforrások   │
                                       │ (SEC, ECB, AI stb.)  │
                                       └──────────────────────┘
```

- A **böngésző** megjeleníti az oldalt.
- A **szerver** (Next.js) futtatja a kódunkat: lekéri az adatokat, számol, és visszaküldi az eredményt.
- Az **adatbázis** (Supabase / PostgreSQL) tartósan tárolja az adatokat: a portfóliót, a letöltött pénzügyi kimutatásokat stb.
- A **külső adatforrások** (API-k) adják az árfolyamokat, a kimutatásokat és a devizaárfolyamokat.

## 3. A dokumentáció használata

1. **Mindig az aktuális fázis dokumentumával kezdj** (`docs/phases/PHASE_XX_...md`). A fázisok sorrendje kötött: ne ugorj át fázist.
2. Minden fázisdokumentum **ugyanazt a 21 fejezetet** tartalmazza. A legfontosabbak:
   - **4. Előfeltételek** – mi legyen kész, mielőtt elkezded;
   - **9. Részletes, lépésenkénti útmutató** – ezt kövesd sorban;
   - **10–11. Terminálparancsok** és magyarázatuk;
   - **16. Tesztelési útmutató** – így ellenőrzöd, hogy működik;
   - **18. Gyakori hibák és megoldásuk** – ha elakadsz, itt nézd meg először;
   - **19. Ellenőrzőlista** és **20. Definition of Done** – csak akkor kész a fázis, ha minden pont teljesül.
3. Ha egy fogalmat nem értesz, keresd meg a [13_GLOSSARY.md](13_GLOSSARY.md) fogalomtárban.
4. A [project/PROJECT_STATUS.md](project/PROJECT_STATUS.md) mindig megmutatja, hol tart a projekt.

## 4. A terminál (parancssor) használata Windows 11-en

A **terminál** egy szöveges ablak, ahová parancsokat írsz. Ebben a projektben a **PowerShell**-t használjuk.

**Megnyitás a VS Code-ban:** menü *Terminal → New Terminal*, vagy a `Ctrl` + `ö` billentyűkombináció (magyar billentyűzeten).

**Alapszabályok:**

| Szabály | Magyarázat |
|---|---|
| Mindig a projektmappában futtasd a parancsokat | `C:\Users\<felhasználónév>\Documents\Equity Analyst` – a VS Code terminálja alapból itt nyílik meg |
| Ellenőrizd, hol vagy | `Get-Location` – kiírja az aktuális mappát |
| Lépj a projektmappába | `Set-Location "$HOME\Documents\Equity Analyst"` (az idézőjel a szóköz miatt kell) |
| Egy parancs futását leállítani | `Ctrl` + `C` (pl. a fejlesztői szerver leállításához) |
| Korábbi parancs újrahívása | Felfelé nyíl billentyű |

**Példa:**

```powershell
# Ez egy megjegyzés: a # utáni részt a PowerShell nem hajtja végre.
node --version
```

Elvárt eredmény: egy verziószám, például `v26.10.0`.

> A dokumentációban a parancsok **PowerShell** szintaxisúak. Ahol a CMD vagy a Bash eltér, ott külön jelöljük.

## 5. Egy fázis végrehajtásának menete

```text
1. Elolvasod a fázisdokumentumot (legalább az 1–8. fejezetet).
2. Ellenőrzöd az előfeltételeket (4. fejezet).
3. Lépésenként végrehajtod a 9. fejezetet. Minden lépés után ellenőrzöd az elvárt eredményt.
4. Lefuttatod a teszteket (16. fejezet).
5. Végigmész az ellenőrzőlistán (19. fejezet).
6. Készítesz egy Git commitot (mentési pontot).
7. Frissíted a docs/project/PROJECT_STATUS.md fájlt.
```

Ha Claude Code-dal dolgozol, ugyanez történik, de Claude Code végzi a lépéseket, és minden fázis végén megáll.

## 6. Git – a mentési pontok rendszere

A **Git** egy verziókezelő: minden „commit” a projekt egy elmentett állapota, amelyhez bármikor vissza lehet térni.

| Parancs | Mit csinál? |
|---|---|
| `git status` | Megmutatja, mely fájlok változtak a legutóbbi commit óta |
| `git add .` | Kijelöli az összes változást a következő commithoz |
| `git commit -m "feat: rövid leírás"` | Elkészíti a mentési pontot a megadott üzenettel |
| `git log --oneline` | Kilistázza a korábbi commitokat |

**Commitüzenet-formátum** (Conventional Commits): `feat:` új funkció · `fix:` hibajavítás · `docs:` dokumentáció · `test:` teszt · `chore:` karbantartás · `refactor:` átszervezés működésváltozás nélkül.

> **Soha ne commitold** a `.env.local` fájlt: abban titkos kulcsok vannak. A `.gitignore` ezt automatikusan megakadályozza.

## 7. Titkos kulcsok (API-kulcsok) kezelése

- Az **API-kulcs** egy jelszószerű azonosító, amellyel egy külső szolgáltatás felismer.
- A kulcsok a `.env.local` fájlba kerülnek (ez nem kerül fel a Gitbe).
- A `.env.example` fájl csak a változók **nevét** tartalmazza, érték nélkül. Ez a minta verziókezelt.
- `NEXT_PUBLIC_` előtagú változó **a böngészőbe is eljut**, ezért abba **soha** nem kerülhet titkos kulcs.

## 8. Hogyan olvass pénzügyi adatot az alkalmazásban?

Minden szám mellett látni fogod:

| Jelölés | Jelentés |
|---|---|
| Forrás-jelvény (pl. „SEC EDGAR”) | Honnan származik az adat |
| Dátum | Mikor kérte le az alkalmazás, és melyik időszakra vonatkozik |
| „Becslés” | Nem tényleges, hanem előrejelzett vagy feltételezett érték |
| „—” és „Nincs adat” | Az adat hiányzik (ez **nem** nulla!) |
| „Nem értelmezhető” | Az érték matematikailag kiszámolható volna, de félrevezető lenne (pl. P/E negatív EPS mellett) |
| **DEMO** / **MOCK** | Bemutató adat, nem valódi |

## 9. Ha elakadsz

1. Olvasd el a hibaüzenetet: általában megmondja, melyik fájl hányadik sorában van a probléma.
2. Nézd meg a fázisdokumentum **18. Gyakori hibák és megoldásuk** fejezetét.
3. Futtasd újra a parancsot. Ha a hiba ugyanaz, másold ki a teljes hibaüzenetet, és kérdezd meg Claude Code-ot.
4. Ha valami nagyon elromlott, a Git segítségével visszatérhetsz az utolsó működő commithoz. Ezt mindig egyeztesd, mert a nem commitolt munka elveszhet.

## 10. A tanulási út javasolt sorrendje

| Fázis | Mit tanulsz meg közben? |
|---|---|
| 01 | Terminál, Node.js, npm, Git, VS Code |
| 02 | HTML/JSX, React-komponens, Next.js routing, TypeScript alapok |
| 03 | CSS / Tailwind, komponenskönyvtár, reszponzív felület |
| 04 | Rétegzett architektúra, interfész, adatbázis, bejelentkezés |
| 05 | Függvények, unit teszt, pontos decimális számítás |
| 06 | API, HTTP, JSON, async/await, hibakezelés, cache |
| 07–09 | Adatmegjelenítés, táblázatok, grafikonok, űrlapok |
| 10 | AI API-k, strukturált kimenet, validálás |
| 11 | Összetett üzleti logika, tranzakciók, jogosultságok |
| 12–13 | Tesztelés, minőségbiztosítás, élesítés |
