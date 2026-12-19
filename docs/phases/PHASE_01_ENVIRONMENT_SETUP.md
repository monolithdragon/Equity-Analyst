# PHASE 01 – Environment Setup (fejlesztőkörnyezet és üres Next.js projekt)

| Mező | Érték |
|---|---|
| Fázis | 01 |
| Státusz | REVIEW (2026-12-19: a lépéseket Claude Code végrehajtotta; hátra: Docker – lásd 19. fejezet) |
| Becsült idő | 1–2 óra |
| Dokumentum állapota | Végrehajtva és a tényleges eredményhez igazítva (2026-12-19). Eltérések a tervtől: [ADR-0011](../adr/ADR-0011-eslint-9-and-tailwind-turbopack.md) és a 15. fejezet „Végrehajtási eltérések” része |
| Backlog | T-01-01 … T-01-09 |

## 1. Fázis célja

Működő fejlesztőkörnyezet és egy **üres, elinduló Next.js 16 projekt** a `Equity Analyst` mappában, pontosan rögzített csomagverziókkal,
formázóval, környezetiváltozó-mintával és első Git-commitmal.

## 2. Mit fogunk elkészíteni?

- Ellenőrzött eszközök: Node.js, npm, Git, VS Code, Docker Desktop.
- Git-alapbeállítás (név, e-mail, alapértelmezett ág, sorvégek).
- Next.js 16.5.3 projekt TypeScripttel, Tailwind CSS 4-gyel, ESLinttel, `src/` könyvtárral és `@/*` importaliasszal.
- Pontos verziók (`.npmrc`: `save-exact=true`), TypeScript 6.0.3.
- Prettier-formázó, VS Code-ajánlások.
- `.env.example` (minden változónév, érték nélkül) és `.env.local` (helyi titkok – nem kerül Gitbe).
- Első commit.

## 3. Miért van szükség erre?

Minden további fázis erre épül. A pontos verziók miatt a projekt minden gépen ugyanúgy épül fel. A `.env.example` megmutatja, milyen titkok kellenek,
anélkül hogy bármelyiket kiadná. A formázó egységes kódot ad, így a változások (diffek) könnyen olvashatók.

## 4. Előfeltételek

- A Phase 00 kész: a `docs/` mappa és a `CLAUDE.md` létezik, a `git init` lefutott.
- Windows 11, rendszergazdai jog nélkül is működő telepítés (winget).
- Internetkapcsolat.

## 5. Szükséges programok és eszközök

| Eszköz | Minimum verzió | Ellenőrzés | Telepítés, ha hiányzik |
|---|---|---|---|
| Node.js | 20.9 (Next.js), 22.12 / 24 / ≥ 26 (Vitest) – **ajánlott: 26.x** | `node --version` | `winget install --id OpenJS.NodeJS.LTS -e` (előtte `winget show OpenJS.NodeJS.LTS`: a verzió 26.x legyen) |
| npm | a Node.js-sel érkezik | `npm --version` | – |
| Git | 2.4x+ | `git --version` | `winget install --id Git.Git -e` |
| VS Code | aktuális | `code --version` | `winget install --id Microsoft.VisualStudioCode -e` |
| Docker Desktop | aktuális | `docker --version` | `winget install --id Docker.DockerDesktop -e` (a Phase 04-től kell) |
| Claude Code | aktuális | `claude --version` | már telepítve |

## 6. Új fogalmak magyarázata

| Fogalom | Magyarázat |
|---|---|
| **Node.js** | Program, amely JavaScriptet futtat a gépen; a Next.js ezen fut |
| **npm** | Csomagkezelő: letölti a projekt függőségeit a `node_modules` mappába |
| **`package.json`** | A projekt „személyi igazolványa”: név, szkriptek (`npm run …`), függőségek listája |
| **`package-lock.json`** | A ténylegesen telepített pontos verziók listája – verziókezelt fájl |
| **`npx`** | Egy csomag parancsát futtatja (pl. `npx create-next-app`) |
| **Scaffold (váz)** | Egy eszköz által generált kiinduló projektstruktúra |
| **`.env.local`** | Helyi titkok fájlja; a Next.js automatikusan beolvassa, a Git figyelmen kívül hagyja |
| **ESLint / Prettier** | Az ESLint kódhibákat keres, a Prettier egységesre formázza a kódot |
| **winget** | A Windows beépített csomagtelepítője |

## 7. A létrehozandó fájlok listája

| Fájl | Ki hozza létre? |
|---|---|
| `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `next-env.d.ts`, `AGENTS.md`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`, `src/app/favicon.ico`, `public/*` | `create-next-app` (generált; `postcss.config.mjs` a 16.5.3-as sablonban **nincs** – ADR-0011) |
| `.npmrc` | Kézzel (12. fejezet) |
| `.gitattributes` | Kézzel |
| `.env.example` | Kézzel |
| `.env.local` | Másolással a `.env.example`-ből (a valódi értékeket **te** írod be) |
| `.prettierrc.json`, `.prettierignore` | Kézzel |
| `.vscode/extensions.json`, `.vscode/settings.json` | Kézzel |

## 8. A fájlok és mappák pontos helye

Minden fájl a projekt gyökerébe kerül: `C:\Users\<felhasználó>\Documents\Equity Analyst\`. Kivételek: `.vscode\` (almappa), `src\` és `public\` (generált).

```text
Equity Analyst\
├── .claude\  .vscode\  docs\  public\  src\app\
├── .env.example  .env.local  .gitattributes  .gitignore  .npmrc  .prettierignore  .prettierrc.json
├── AGENTS.md  CLAUDE.md  README.md  eslint.config.mjs  next-env.d.ts  next.config.ts
└── package.json  package-lock.json  tsconfig.json
```

## 9. Részletes, lépésenkénti útmutató

**1. lépés – Terminál megnyitása a projektmappában.** VS Code → *File → Open Folder…* → `Documents\Equity Analyst`, majd *Terminal → New Terminal*.
Ellenőrzés: `Get-Location` → a kiírt útvonal a projektmappára végződik.

**2. lépés – Eszközök ellenőrzése.** Futtasd a 10. fejezet „A” blokkját. Ha valamelyik hibát ad, telepítsd az 5. fejezet szerint, majd **zárd be és nyisd újra** a VS Code-ot (az új program csak így kerül be a PATH-ba).

**3. lépés – PowerShell-szkriptfuttatás engedélyezése (csak ha kell).** Ha az `npm --version` hibája „running scripts is disabled on this system”, futtasd a „B” blokkot.

**4. lépés – Git-beállítás.** „C” blokk; a nevet és az e-mailt a sajátodra cseréld. Ezek a commitokban jelennek meg.

**5. lépés – A projektalapok fájljai.** Hozd létre a `.npmrc`, `.gitattributes` fájlt a 12. fejezet tartalmával (VS Code: *File → New File*, majd mentés a gyökérbe pontosan ezzel a névvel).

**6. lépés – A `create-next-app` kapcsolóinak ellenőrzése.** „D” blokk első parancsa. Nézd meg, hogy a listában szerepel-e: `--ts`, `--tailwind`, `--eslint`, `--app`, `--src-dir`, `--import-alias`, `--use-npm`, `--skip-install`, `--disable-git`, `--yes`. Ha valamelyik hiányzik vagy átnevezték, a „D” blokk második parancsát ehhez kell igazítani (ezt jelezd Claude Code-nak).

**7. lépés – Váz generálása almappába.** „D” blokk második parancsa. **Miért almappába?** Mert a mappanév („Equity Analyst”: szóköz és nagybetű) nem érvényes npm-csomagnév, és a gyökérben lévő `CLAUDE.md` / `.claude` ütközne a generátorral. A váz az `equity-analyst` almappába kerül (a mappanév npm-kompatibilis, kisbetűs, kötőjeles alakja), és ez lesz a csomagnév is.

**8. lépés – A váz áthelyezése a gyökérbe.** „E” blokk. A szkript minden fájlt áthelyez, **kivéve** azokat, amelyek a gyökérben már léteznek (pl. `README.md`, `.gitignore`, esetleg `CLAUDE.md`/`AGENTS.md`). Ezeket kiírja „KIHAGYVA” megjegyzéssel. A kihagyott fájlokat **nézd meg** (`Get-Content .\equity-analyst\<fájl>`), és jelezd, ha valamelyik tartalmát át kell venni. Csak ezután töröld az almappát (az „E” blokk utolsó sora).

**9. lépés – Függőségek telepítése és a verziók rögzítése.** „F” blokk. Ellenőrzés: `npm ls next react typescript tailwindcss` a 03-as dokumentum verzióit mutatja, és nincs `UNMET PEER DEPENDENCY` vagy `invalid` sor.

**10. lépés – Szkriptek a `package.json`-ban.** Nyisd meg a `package.json` fájlt, és a `"scripts"` blokkot cseréld a 12. fejezet szerintire.

**11. lépés – Prettier és VS Code-beállítások.** „G” blokk (telepítés), majd a `.prettierrc.json`, `.prettierignore`, `.vscode/extensions.json`, `.vscode/settings.json` létrehozása a 12. fejezet szerint. A VS Code jobb alsó sarkában felugró „Install recommended extensions” ajánlatot fogadd el.

**12. lépés – Környezeti változók.** Hozd létre a `.env.example` fájlt (12. fejezet), majd „H” blokk: a `.env.local` másolat elkészül. **A `.env.local`-ba most még nem kell semmit írni**; az értékeket a Phase 04, 06 és 10 adja meg. A `.env.local` tartalmát soha ne másold be chatbe vagy dokumentumba.

**13. lépés – Első indítás.** „I” blokk első parancsa. Nyisd meg a böngészőben a http://localhost:3000 címet: a Next.js kezdőoldala jelenik meg. Állítsd le: `Ctrl` + `C`.

**14. lépés – Minőségellenőrzés.** „I” blokk további parancsai: lint, typecheck, build, formázás. Mindegyik hiba nélkül fusson le.

**15. lépés – Docker ellenőrzése.** Indítsd el a Docker Desktopot, majd „J” blokk. (Ha most nem működik, az a Phase 04-ig ráér, de jelezd.)

**16. lépés – Első commit.** „K” blokk. Előtte a `git status` listájában **ne** szerepeljen `.env.local`.

## 10. Minden szükséges terminálparancs

Futtatási hely: **a projekt gyökérmappája** (PowerShell).

```powershell
# --- A) Eszközök ellenőrzése ---
node --version
npm --version
git --version
code --version
docker --version

# --- B) Szkriptfuttatás engedélyezése a saját felhasználónak (csak ha az npm hibát ad) ---
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned

# --- C) Git-alapbeállítás (egyszer kell gépenként) ---
git config --global user.name "Saját Név"
git config --global user.email "sajat@email.hu"
git config --global init.defaultBranch main
git config core.autocrlf false   # csak ebben a repóban (a többi projektet nem érinti)
git branch -m main        # ha a meglévő repository ága még nem 'main'

# --- D) Váz generálása ---
npx create-next-app@16.5.3 --help
npx create-next-app@16.5.3 equity-analyst --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --skip-install --disable-git --no-agent-feedback --yes

# --- E) A váz áthelyezése a gyökérbe (meglévő fájlt nem ír felül) ---
$src = Join-Path (Get-Location) "equity-analyst"
Get-ChildItem -LiteralPath $src -Force | ForEach-Object {
  $target = Join-Path (Get-Location) $_.Name
  if (Test-Path -LiteralPath $target) { "KIHAGYVA (már létezik): $($_.Name)" }
  else { Move-Item -LiteralPath $_.FullName -Destination $target; "Áthelyezve: $($_.Name)" }
}
Get-ChildItem -LiteralPath $src -Force          # csak a KIHAGYVA fájlok maradtak – nézd át őket!
# Átnézés után:
Remove-Item -LiteralPath $src -Recurse -Force

# --- F) Telepítés és pontos verziók ---
npm install
npm install --save-exact next@16.5.3 react@19.3.1 react-dom@19.3.1
npm install --save-dev --save-exact typescript@6.0.3 @types/node@26.6.12 @types/react@19.3.4 @types/react-dom@19.3.0 tailwindcss@4.3.5 @tailwindcss/turbopack@4.3.5 eslint@9.39.5 eslint-config-next@16.5.3
npm prune
npm ls next react react-dom typescript tailwindcss eslint eslint-config-next

# --- G) Prettier ---
npm install --save-dev --save-exact prettier@3.10.3 prettier-plugin-tailwindcss@0.8.1

# --- H) .env.local létrehozása a mintából (csak ha még nem létezik) ---
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
git check-ignore -v .env.local     # elvárt: a .gitignore egy sorára hivatkozik

# --- I) Indítás és ellenőrzés ---
npm run dev            # böngésző: http://localhost:3000 – leállítás: Ctrl + C
npm run lint
npm run typecheck
npm run build
npm run format:check

# --- J) Docker ---
docker info

# --- K) Első commit ---
git status
git add .
git commit -m "chore: scaffold Next.js 16 project with pinned dependencies"
git log --oneline
```

**CMD-megfelelők:** a `Copy-Item .env.example .env.local` helyett `copy .env.example .env.local`. Az „E” blokknak nincs egyszerű CMD-megfelelője; PowerShellben futtasd.
**Bash (macOS/Linux):** `cp .env.example .env.local`; áthelyezés: `rsync -a --ignore-existing equity-analyst/ ./` és utána `rm -rf equity-analyst` (a kihagyott fájlok átnézése után).

## 11. A terminálparancsok részletes magyarázata

| Parancs | Mit csinál? |
|---|---|
| `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` | Engedélyezi a helyi szkripteket (az `npm.ps1`-et) a saját felhasználódnak; a letöltött, aláíratlan szkriptek tiltva maradnak |
| `git config --global core.autocrlf false` | A Git nem alakítja át a sorvégeket; a sorvégeket a `.gitattributes` szabályozza (LF) |
| `npx create-next-app@16.5.3 equity-analyst …` | Pontosan a 16.5.3-as generátorral létrehozza a vázat. `--ts`: TypeScript; `--tailwind`: Tailwind CSS; `--eslint`: ESLint; `--app`: App Router; `--src-dir`: `src/` mappa; `--import-alias "@/*"`: `@/components/...` stílusú importok; `--use-npm`: npm; `--skip-install`: még nem telepít (a gyökérben tesszük); `--disable-git`: nem hoz létre új repositoryt (már van); `--yes`: a többi kérdésre az alapértelmezést adja |
| `Get-ChildItem … Move-Item` | Az almappa elemeit a gyökérbe mozgatja; a már létező fájlt nem írja felül |
| `npm install` | Telepíti a `package.json` függőségeit, és létrehozza a `package-lock.json`-t |
| `npm install --save-exact pkg@x.y.z` | Pontosan ezt a verziót telepíti és rögzíti (nincs `^` a verzió előtt) |
| `npm ls …` | A telepített verziók fája; a peer-hibákat is jelzi |
| `git check-ignore -v .env.local` | Ellenőrzi, hogy a Git valóban figyelmen kívül hagyja-e a fájlt |
| `npm run dev` | Fejlesztői szerver automatikus frissítéssel |
| `npm run build` | Éles build; típus- és buildhibát is jelez |
| `docker info` | A Docker motor állapota; ha hibát ad, a Docker Desktop nem fut |
| `git add .` + `git commit -m` | Minden változás mentése egy commitba |

## 12. A szükséges kód

**`.npmrc`**
```ini
save-exact=true
engine-strict=true
```

**`.gitattributes`**
```gitattributes
* text=auto eol=lf
*.png binary
*.jpg binary
*.ico binary
*.woff2 binary
```

**`package.json` – a `"scripts"` blokk** (a többi részt ne módosítsd; a `"name"` értéke `"equity-analyst"` legyen, és add hozzá az `"engines"` mezőt):
```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "eslint .",
    "typecheck": "next typegen && tsc --noEmit",
    "format": "prettier --write .",
    "format:check": "prettier --check ."
  },
  "engines": {
    "node": ">=26.0.0"
  }
}
```

**`.prettierrc.json`**
```json
{
  "semi": true,
  "singleQuote": true,
  "trailingComma": "all",
  "printWidth": 100,
  "plugins": ["prettier-plugin-tailwindcss"]
}
```

**`.prettierignore`**
```text
.next
node_modules
coverage
playwright-report
test-results
package-lock.json
docs
supabase/.temp
src/infrastructure/db/database.types.ts
```

**`.vscode/extensions.json`**
```json
{
  "recommendations": [
    "dbaeumer.vscode-eslint",
    "esbenp.prettier-vscode",
    "bradlc.vscode-tailwindcss",
    "ms-playwright.playwright",
    "vitest.explorer"
  ]
}
```

**`.vscode/settings.json`**
```json
{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "editor.codeActionsOnSave": { "source.fixAll.eslint": "explicit" },
  "typescript.tsdk": "node_modules/typescript/lib",
  "files.eol": "\n"
}
```

**`.env.example`**
```bash
# ------------------------------------------------------------------
# Equity Analyst – környezeti változók MINTÁJA
# Másold le .env.local néven, és ott töltsd ki. Ide SOHA ne írj valódi értéket!
# NEXT_PUBLIC_ előtag = a böngészőbe is eljut → titok nem lehet.
# ------------------------------------------------------------------

# --- Supabase (Phase 04) ---
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=

# --- Adatforrások (Phase 06) ---
# Formátum: EquityAnalyst <kapcsolattartó e-mail> (a SEC kéri)
SEC_USER_AGENT=
ALPHA_VANTAGE_API_KEY=
FMP_API_KEY=
TWELVE_DATA_API_KEY=
OPENFIGI_API_KEY=
FINNHUB_API_KEY=
# live | fixture  (fixture = rögzített tesztadatok, MOCK jelöléssel)
DATA_PROVIDER_MODE=live

# --- AI (Phase 10) ---
GEMINI_API_KEY=
GROQ_API_KEY=
ANTHROPIC_API_KEY=

# --- Üzemeltetés (Phase 13) ---
CRON_SECRET=
APP_BASE_URL=http://localhost:3000
```

## 13. A kód részletes, kezdőknek szóló magyarázata

- **`.npmrc`**: az npm beállításai ebben a projektben. A `save-exact=true` miatt minden új csomag pontos verzióval kerül a `package.json`-ba. Az `engine-strict=true` miatt az npm hibát ad, ha a Node.js verziója nem felel meg az `engines` mezőnek.
- **`.gitattributes`**: minden szövegfájl LF sorvéggel kerül a Gitbe (Windows alatt is), így nincs „minden sor megváltozott” hamis diff. A képek binárisak.
- **`scripts`**: rövid nevek hosszabb parancsokhoz. Az `npm run typecheck` a `tsc --noEmit` parancsot futtatja: típusellenőrzés fájlgenerálás nélkül.
- **`.prettierrc.json`**: formázási szabályok (pontosvessző, egyszeres idézőjel, 100 karakteres sorhossz); a Tailwind-plugin rendezi az osztályneveket.
- **`.prettierignore`**: amit a Prettier nem formáz (generált fájlok, és a dokumentáció, mert a Markdown-táblázatokat kézzel tartjuk rendben).
- **`.vscode/*`**: ajánlott bővítmények és mentéskori automatikus formázás.
- **`.env.example`**: a változók „étlapja” megjegyzésekkel, értékek nélkül. A `DATA_PROVIDER_MODE=fixture` értékkel később internet és kulcs nélkül, rögzített adatokkal is futtatható az alkalmazás.

## 14. A komponensek közötti kapcsolat

```text
.npmrc ──► npm install ──► package.json + package-lock.json ──► node_modules
.env.example ──másolás──► .env.local ──(Next.js betölti)──► process.env (csak szerveren, kivéve NEXT_PUBLIC_)
eslint.config.mjs + tsconfig.json ──► npm run lint / typecheck
.prettierrc.json ──► npm run format (és VS Code mentéskor)
.gitignore + .gitattributes ──► git add / commit
```

## 15. A hibakezelés

- A „D–E” lépésben a szkript **nem ír felül** meglévő fájlt; a kihagyott fájlokat kézzel kell átnézni.
- Ha az `npm install` peer-hibát ad (`ERESOLVE`), **ne** használd a `--force` vagy `--legacy-peer-deps` kapcsolót: jelezd a hibát, és a verziótáblát kell felülvizsgálni.
- Ha a `create-next-app` kapcsolói eltérnek, a parancsot a `--help` alapján kell módosítani, és ezt ebben a dokumentumban rögzíteni.

**Végrehajtási eltérések (2026-12-19, tény):**

| Terv | Tényleges | Ok |
|---|---|---|
| `git config --global core.autocrlf false` | Repó-szintű `git config core.autocrlf false` | A rendszer-szintű érték `true` volt; a globális módosítás a felhasználó többi projektjét is érintené. A sorvégeket a `.gitattributes` úgyis LF-re kényszeríti |
| – | `--no-agent-feedback` kapcsoló | Az új 16.5.3-as kapcsoló nélkül a generátor anonim visszajelzést készítene elő a Next.js-nek |
| `@tailwindcss/postcss` + `postcss.config.mjs` | `@tailwindcss/turbopack@4.3.5`, a `next.config.ts`-ben bekötve | Ez a 16.5.3-as sablon alapértelmezése – [ADR-0011](../adr/ADR-0011-eslint-9-and-tailwind-turbopack.md) |
| `eslint@10.17.0` | `eslint@9.39.5` | ESLint 10-zel az `npm ls` `invalid` peer-hibát ad – ADR-0011 |
| `"typecheck": "tsc --noEmit"` | `"next typegen && tsc --noEmit"` | A `layout.tsx` a Next.js által generált `LayoutProps` globális típust használja; build nélkül a `tsc` nem találja (`TS2304`) |
| `version: 0.1.0` (generált) | `0.0.0` | A CHANGELOG szerint a `0.1.0` a Phase 03 mérföldköve |
| `.env.local` másolását Claude Code végzi | A felhasználó futtatja a „H” blokkot | A `.claude/settings.json` (helyesen) tiltja, hogy Claude Code írja a `.env.local`-t |

A generált `next.config.ts` bekapcsolja a `cacheComponents` és a `partialPrefetching` opciót – ezek hatását a Phase 02 elején kell átnézni.
A Next.js anonim telemetriát gyűjt (`next build` kimenete); kikapcsolás a felhasználó döntése: `npx next telemetry disable`.

## 16. Tesztelési útmutató

| # | Ellenőrzés | Parancs | Elvárt |
|---|---|---|---|
| 1 | Node-verzió | `node --version` | `v26.x` |
| 2 | Pontos verziók | `npm ls next react typescript` | `next@16.5.3`, `react@19.3.1`, `typescript@6.0.3` |
| 3 | Fejlesztői szerver | `npm run dev` | http://localhost:3000 betölt |
| 4 | Lint | `npm run lint` | 0 hiba |
| 5 | Típusellenőrzés | `npm run typecheck` | 0 hiba |
| 6 | Build | `npm run build` | „Compiled successfully” / sikeres kimenet |
| 7 | Formázás | `npm run format:check` | „All matched files use Prettier code style!” (előtte szükség esetén `npm run format`) |
| 8 | Titokvédelem | `git check-ignore -v .env.local` | a `.gitignore` sorát mutatja |
| 9 | Docker | `docker info` | szerverinformációk, hiba nélkül |

## 17. A várt eredmény

- A http://localhost:3000 címen a Next.js kezdőoldala látszik.
- A `git log --oneline` két commitot mutat: a Phase 00 dokumentációját (ha jóváhagytad) és a vázat.
- A `package.json` minden függősége `^` nélküli, pontos verzió.

## 18. Gyakori hibák és megoldásuk

| Hiba | Ok | Megoldás |
|---|---|---|
| `npm : File …\npm.ps1 cannot be loaded because running scripts is disabled` | PowerShell-végrehajtási szabály | „B” blokk |
| `'node' is not recognized` | A Node.js nincs a PATH-ban | Telepítés után zárd be és nyisd újra a VS Code-ot |
| `Could not create a project called "Equity Analyst"` | Érvénytelen npm-név | Az almappás megoldást használd (7. lépés) |
| `The directory … contains files that could conflict` | A célmappa nem üres | Almappába generálj (7. lépés) |
| `ERESOLVE unable to resolve dependency tree` | Peer-ütközés | Ne erőltesd; nézd meg az `npm ls` kimenetét, és jelezd |
| `EBADENGINE` | A Node.js túl régi az `engine-strict` miatt | Frissítsd a Node.js-t 26.x-re |
| `Port 3000 is in use` | Egy másik szerver fut | Állítsd le (`Ctrl` + `C` a másik terminálban), vagy `npm run dev -- -p 3001` |
| `docker info` hiba | A Docker Desktop nem fut | Indítsd el a Start menüből, várd meg a „Engine running” állapotot |

## 19. Ellenőrzőlista

- [x] Minden eszköz verziója megfelel az 5. fejezetnek. (A Docker Desktop telepítve, de a motor nem futott – 16/9.)
- [x] A Git-név és -e-mail be van állítva; az ág neve `main`.
- [x] A váz a gyökérben van; az almappa törölve (a kihagyott fájlok átnézése után).
- [x] A `package.json` neve `equity-analyst`, a verziók pontosak, a szkriptek a 12. fejezet szerintiek.
- [x] A `.npmrc`, `.gitattributes`, `.prettierrc.json`, `.prettierignore`, `.vscode/*` és `.env.example` létezik.
- [x] A `.env.local` létezik (a felhasználó hozta létre), és a Git figyelmen kívül hagyja.
- [ ] A 16. fejezet minden ellenőrzése PASS. (1–8 PASS; 9 – Docker – FAIL: a motor nem futott.)
- [x] Commit elkészült.

## 20. Definition of Done

A fázis kész, ha a 19. fejezet minden pontja teljesül, a `npm run lint`, `typecheck` és `build` ténylegesen lefutott és sikeres,
a `docs/project/PROJECT_STATUS.md` és a `DEVELOPMENT_LOG.md` frissült, és a felhasználó megkapta a fáziszáró összefoglalót.

## 21. A következő fázis előkészítése

- Olvasd el: [PHASE_02_NEXTJS_FOUNDATION.md](PHASE_02_NEXTJS_FOUNDATION.md).
- Nézd meg a generált `src/app/layout.tsx` és `src/app/page.tsx` fájlt: a Phase 02 ezeket cseréli le.
- Ellenőrizd, hogy a VS Code ajánlott bővítményei telepítve vannak.
