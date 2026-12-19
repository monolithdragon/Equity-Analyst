# PHASE 00 – Project Planning (tervezés és dokumentáció)

| Mező | Érték |
|---|---|
| Fázis | 00 |
| Státusz | DONE (konzisztencia-ellenőrzés PASS, 2026-12-19) |
| Dátum | 2026-12-19 |
| Dokumentum állapota | Végleges (ennek a fázisnak a jegyzőkönyve) |
| Backlog | T-00-01 … T-00-08 ([../project/TASK_BACKLOG.md](../project/TASK_BACKLOG.md)) |

## 1. Fázis célja

A teljes projekt megtervezése **programozás előtt**: követelmények, architektúra, adatbázis, pénzügyi képletek, adatforrások,
AI-elemzés, UI/UX, tesztelés, biztonság, élesítés, és mind a 14 fejlesztési fázis lépésenkénti dokumentációja.

## 2. Mit fogunk elkészíteni?

- A `docs/` teljes dokumentációs struktúráját (00–13 alapdokumentum, 10 ADR, 14 fázisdokumentum, élő projektállapot-dokumentumok).
- A projekt Claude Code-beállításait (`CLAUDE.md`, `.claude/settings.json`, `.claude/rules/`).
- A `README.md` és a `.gitignore` fájlt.
- Egy üres Git-repositoryt (`git init`).

## 3. Miért van szükség erre?

Egy ekkora alkalmazásnál (pénzügyi motor, több adatforrás, AI, portfólió) terv nélkül könnyű olyan döntést hozni, amelyet később drága visszacsinálni.
Ilyen például a pontatlan számtípus, egy rossz azonosítási modell (ticker ≠ egyedi) vagy egy tiltott adatforrás. A dokumentáció azt is biztosítja,
hogy a fejlesztés AI nélkül is követhető maradjon.

## 4. Előfeltételek

- A felhasználó projektleírása (Stock & ETF Analyzer prompt).
- A felhasználó döntései (2026-12-19): személyes használat · globális piacok · UCITS holdings → hivatalos fájlimport · magyar felület és dokumentáció.
- Hozzáférés a munkakönyvtárhoz: `C:\Users\<felhasználó>\Documents\Equity Analyst` (a fázis kezdetén **üres** volt).

## 5. Szükséges programok és eszközök

| Eszköz | Mire kellett? | Állapot (tény) |
|---|---|---|
| Claude Code | Dokumentáció írása, kutatás | Telepítve |
| PowerShell | Verzió- és dokumentumellenőrzés | Windows 11 része |
| Node.js / npm | `npm view` a csomagverziók ellenőrzéséhez | 26.10.0 / 12.2.0 |
| Git | `git init` | 2.56.1 |
| Webes keresés | Adatforrások és AI-szolgáltatók aktuális feltételei | – |

## 6. Új fogalmak magyarázata

| Fogalom | Magyarázat |
|---|---|
| Követelmény (FR/NFR) | Amit az alkalmazásnak tudnia kell (funkcionális), illetve ahogyan tudnia kell (nem funkcionális: pontosság, biztonság, sebesség) |
| Elfogadási kritérium (AC) | Ellenőrizhető feltétel, amely alapján egy követelmény teljesítettnek tekinthető |
| MVP | Az első, teljes értékűen használható verzió |
| ADR | Döntési rekord: mit és miért döntöttünk |
| Backlog | A még elvégzendő feladatok rendezett listája |
| Kockázatnyilvántartás | A lehetséges problémák listája valószínűséggel, hatással és megelőzéssel |

További fogalmak: [../13_GLOSSARY.md](../13_GLOSSARY.md).

## 7. A létrehozandó fájlok listája

| Fájl | Tartalom |
|---|---|
| `CLAUDE.md` | Rövid projektutasítás Claude Code-nak |
| `README.md` | Belépési pont |
| `.gitignore` | A Gitből kizárt fájlok (titkok, build-kimenet) |
| `.claude/settings.json` | Claude Code-jogosultságtiltások (`.env*`) |
| `.claude/rules/10-code-quality.md`, `20-documentation.md`, `30-financial-domain.md`, `40-database.md` | Témakör- és útvonalfüggő szabályok |
| `docs/00_PROJECT_OVERVIEW.md` … `docs/13_GLOSSARY.md` | 14 alapdokumentum |
| `docs/adr/README.md`, `ADR-0000` … `ADR-0010` | Döntési rekordok |
| `docs/phases/PHASE_00_…` … `PHASE_13_…` | 14 fázisdokumentum |
| `docs/project/PROJECT_STATUS.md`, `TASK_BACKLOG.md`, `RISK_REGISTER.md`, `DEFINITION_OF_DONE.md`, `AI_CONTEXT.md`, `DEVELOPMENT_LOG.md`, `CHANGELOG.md` | Élő projektállapot |

## 8. A fájlok és mappák pontos helye

```text
C:\Users\<felhasználó>\Documents\Equity Analyst\
├── CLAUDE.md · README.md · .gitignore
├── .claude\settings.json
├── .claude\rules\*.md
└── docs\
    ├── 00_PROJECT_OVERVIEW.md … 13_GLOSSARY.md
    ├── adr\
    ├── phases\
    └── project\
```

## 9. Részletes, lépésenkénti útmutató

Ez a fázis a jegyzőkönyve annak, ami történt. Ha egyszer újra kellene csinálni, a lépések:

1. **Felmérés:** a munkakönyvtár tartalmának listázása → üres volt, tehát `NEW PROJECT` mód.
2. **Környezet felmérése:** `node --version`, `npm --version`, `git --version`, és a telepített eszközök ellenőrzése.
3. **Tisztázó kérdések** a felhasználónak (felhasználási kör, piacok, ETF-holdings tartalék, nyelv). Ezek a válaszok rögzített döntések lettek.
4. **Verzióellenőrzés:** `npm view <csomag> version` a stack minden csomagjára, a peer-függőségek vizsgálata (ebből derült ki a TypeScript 6 szükségessége).
5. **Kutatás:** az adatforrások és az AI-szolgáltatók aktuális (2026-12-19) feltételei hivatalos oldalakról. Ahol nem sikerült elolvasni, ott **ELLENŐRIZENDŐ** jelölés került a dokumentumba.
6. **Dokumentumok írása** ebben a sorrendben: követelmények → stack → architektúra → adatbázis → képletek → adatforrások → AI → UI → teszt → biztonság → élesítés → fogalomtár → ADR-ek → fázisok → projektállapot.
7. **A képletek tesztértékeinek újraszámolása** PowerShellben (`[math]::Pow` stb.); két eltérés javítva (S-47, S-48, a 9. tizedesjegyben).
8. **Konzisztencia-ellenőrzés** (10. fejezet parancsai).
9. **`git init`** – az első commit csak a felhasználó jóváhagyásával készül.

## 10. Minden szükséges terminálparancs

Futtatási hely: a projekt gyökérmappája (`Set-Location "$HOME\Documents\Equity Analyst"`).

```powershell
# 1) Eszközök verziója
node --version; npm --version; git --version

# 2) Csomagverzió és peer-függőség ellenőrzése (példák)
npm view next version
npm view eslint-config-next@16.5.3 peerDependencies

# 3) A fázisdokumentumok 21 kötelező fejezetének ellenőrzése
Get-ChildItem .\docs\phases\PHASE_*.md | ForEach-Object {
  $n = (Select-String -Path $_.FullName -Pattern '^## (\d{1,2})\. ' | Measure-Object).Count
  "{0,-45} fejezetek: {1}" -f $_.Name, $n
}

# 4) Képlet-ID-k megszámolása
foreach ($p in 'S','E','P','X') {
  $c = (Select-String -Path .\docs\06_FINANCIAL_FORMULAS.md -Pattern "^(### |\| )$p-\d\d" | Measure-Object).Count
  "$p-képletek: $c"
}

# 5) Git-repository létrehozása
git init
git status
```

## 11. A terminálparancsok részletes magyarázata

| Parancs | Magyarázat |
|---|---|
| `node --version` | Kiírja a Node.js verzióját; ha hibát ad, a Node.js nincs telepítve |
| `npm view next version` | Lekérdezi az npm-tárolóból a `next` csomag legfrissebb stabil verzióját (nem telepít semmit) |
| `npm view … peerDependencies` | Megmutatja, milyen más csomagverziókkal kompatibilis egy csomag |
| `Get-ChildItem … \| ForEach-Object { … }` | Végigmegy a fázisfájlokon, és megszámolja a `## <szám>. ` kezdetű sorokat (fejezetcímeket) |
| `Select-String -Pattern` | Szövegminta keresése fájlban (mint a `grep`) |
| `git init` | Üres Git-repositoryt hoz létre (rejtett `.git` mappa); a fájlokat nem módosítja |
| `git status` | Megmutatja, mely fájlok még nincsenek verziókezelve |

**CMD-ben / Bash-ben:** a 3–4. lépés PowerShell-specifikus. Bash megfelelője például: `grep -c '^## [0-9]\{1,2\}\. ' docs/phases/PHASE_*.md`.

## 12. A szükséges kód

Ebben a fázisban **nincs alkalmazáskód**. A fájlok tartalma maga a dokumentáció (lásd a 7. fejezet listáját).

## 13. A kód részletes, kezdőknek szóló magyarázata

Nincs kód. A dokumentumok olvasási sorrendje kezdőknek: [00](../00_PROJECT_OVERVIEW.md) → [01](../01_BEGINNER_GUIDE.md) → [02](../02_PRODUCT_REQUIREMENTS.md) → [04](../04_SYSTEM_ARCHITECTURE.md) → a következő fázis dokumentuma.

## 14. A komponensek közötti kapcsolat

```text
02 Követelmények ──► 04 Architektúra ──► 05 Adatbázis
       │                  │                  │
       ▼                  ▼                  ▼
06 Képletek ◄──── 07 Adatforrások ──► 08 AI ──► 09 UI/UX
       │                                         │
       └──────────► 10 Tesztelés ◄───────────────┘
                         │
               11 Biztonság · 12 Élesítés
                         │
                phases/PHASE_01…13 (a fentiek megvalósítása)
                         │
                project/ (élő állapot, backlog, kockázatok)
```

## 15. A hibakezelés

- Ha egy tényt nem lehetett hivatalos forrásból ellenőrizni (pl. az FMP árazási oldala HTTP 403-at adott), **ELLENŐRIZENDŐ** jelölés került a dokumentumba, és a pontosítás a Phase 06 vagy 10 elején kötelező.
- Ellentmondó források esetén a hivatalos forrás az irányadó; ha nincs ilyen, mindkét adat szerepel, megjelölve.
- A dokumentumok közötti eltérést a konzisztencia-ellenőrzés keresi (16. fejezet).

## 16. Tesztelési útmutató

| Ellenőrzés | Módszer | Elvárt eredmény |
|---|---|---|
| A fázisdokumentumok fejezetei | 10. fejezet, 3. parancs | Mind a 14 fájlban 21 fejezet |
| Képletszám | 10. fejezet, 4. parancs | S: 50, E: 27, P: 14, X: 15 |
| Relatív linkek | Szkript: minden `](…md)` hivatkozás létező fájlra mutat | 0 törött link |
| Tiltott, homályos megfogalmazás | Keresés: „Hozd létre a szükséges fájlokat”, „Implementáld a logikát”, „Kösd össze az API-val”, „Teszteld az alkalmazást” | Csak idézetként szerepelhet (tiltó szabályban) |
| Titkok | Keresés kulcsmintákra (`sk-`, `AIza`, `sb_secret_`) | 0 találat |
| Verziók egyezése | A 03-as dokumentum és a Phase 01 verziótáblája | Egyezik |

## 17. A várt eredmény

- A `docs/` mappa teljes, konzisztens és kezdők számára követhető.
- A `git status` minden új fájlt „untracked”-ként mutat; commit még nincs.
- A felhasználó jóváhagyhatja a Phase 01 indítását.

## 18. Gyakori hibák és megoldásuk

| Hiba | Megoldás |
|---|---|
| A dokumentum egy elavult verziót említ | `npm view <csomag> version`, majd a 03-as dokumentum és az érintett fázis frissítése |
| Egy szolgáltató feltételei megváltoztak | A [07_DATA_SOURCES.md](../07_DATA_SOURCES.md) frissítése dátummal, és ha szükséges, az ADR-0006 felülvizsgálata |
| A `Select-String` ékezetes keresése nem talál | A fájl UTF-8 kódolású; PowerShell 5.1-ben `-Encoding UTF8` kapcsolóval kell keresni |

## 19. Ellenőrzőlista

- [ ] Minden 16.1 szerinti dokumentum létezik.
- [ ] Mind a 14 fázisdokumentum tartalmazza a 21 fejezetet.
- [ ] A képletgyűjteményben 50 S-, 27 E-, 14 P- és 15 X-képlet szerepel tesztértékkel.
- [ ] Nincs törött relatív link.
- [ ] A rögzített döntések az összes érintett dokumentumban egyformán szerepelnek.
- [ ] Az ELLENŐRIZENDŐ pontok fázishoz vannak rendelve.
- [ ] A `docs/project/PROJECT_STATUS.md` frissítve.
- [ ] `git init` lefutott.

## 20. Definition of Done

A Phase 00 akkor kész, ha a 19. fejezet minden pontja teljesül, a konzisztencia-ellenőrzés eredménye dokumentálva van
(`docs/project/DEVELOPMENT_LOG.md`), és a felhasználó megkapta a fáziszáró összefoglalót.

## 21. A következő fázis előkészítése

- Olvasd el: [PHASE_01_ENVIRONMENT_SETUP.md](PHASE_01_ENVIRONMENT_SETUP.md).
- Döntsd el, kéred-e az első Git-commitot a dokumentációról (javasolt: `docs: add Phase 00 planning documentation`).
- Ellenőrizd, hogy a Docker Desktop elindítható-e (a Phase 04-től kell).
- A Phase 01 csak a felhasználó kifejezett utasítására indul.
