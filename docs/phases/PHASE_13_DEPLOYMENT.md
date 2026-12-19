# PHASE 13 – Deployment (élesítés és üzemeltetés)

| Mező | Érték |
|---|---|
| Fázis | 13 |
| Státusz | BACKLOG |
| Becsült idő | 6–10 óra |
| Dokumentum állapota | **TERV** – a Vercel és a Supabase felületének menüpontjai változhatnak; a fázis elején a hivatalos dokumentációval kell összevetni |
| Backlog | T-13-01 … T-13-10 |
| Kapcsolódó | [12_DEPLOYMENT.md](../12_DEPLOYMENT.md) · [11_SECURITY.md](../11_SECURITY.md) |

> **Jóváhagyás szükséges:** éles adatbázis-migráció (`supabase db push`), az első éles telepítés, a saját domain beállítása és bármely fizetős csomag bekapcsolása
> csak a felhasználó **kifejezett** jóváhagyásával történhet.

## 1. Fázis célja

Az alkalmazás biztonságos élesítése személyes használatra: Supabase felhőprojekt, migrációk, Auth-beállítások, Vercel-telepítés környezeti változókkal,
napi cron-frissítés, opcionális saját domain, éles füstteszt, monitorozás, mentés és visszaállítási próba, valamint a karbantartási rend rögzítése.

## 2. Mit fogunk elkészíteni?

- Supabase felhőprojekt EU-régióban; a migrációk élesítése; Auth: Site URL, Redirect URL-ek, nyilvános regisztráció kikapcsolva (a saját fiók után).
- Vercel-projekt GitHub-repositoryból; környezeti változók (Production + Preview); build.
- `vercel.json` cron (napi frissítés) és `CRON_SECRET`-tel védett `/api/cron/daily-refresh`.
- Opcionális saját domain.
- Éles füstteszt-jegyzőkönyv.
- Mentési szkript (`scripts/backup.ps1`) és egy visszaállítási próba egy tesztprojekten.
- Karbantartási rend és üzemeltetési kézikönyv a `docs/project/`-ben.

## 3. Miért van szükség erre?

Így az alkalmazás bárhonnan, böngészőből elérhető, az adatai mentve vannak, és a napi frissítés emberi beavatkozás nélkül fut.

## 4. Előfeltételek

- A Phase 12 DONE, minden minőségkapu teljesül.
- Vercel- és GitHub-fiók; a projekt egy **privát** GitHub-repositoryban (a feltöltés előtt: `git status` tiszta, a titkok nincsenek a historyban).

## 5. Szükséges programok és eszközök

| Eszköz | Megjegyzés |
|---|---|
| Supabase CLI (a projektben) | `npx supabase link`, `db push`, `db dump` |
| Vercel webes felület | Projekt importálása, környezeti változók |
| GitHub | Privát repository |
| Opcionálisan Vercel CLI | Nem szükséges; a webes felület elég |

## 6. Új fogalmak magyarázata

| Fogalom | Magyarázat |
|---|---|
| **Production / Preview** | Éles telepítés a `main` ágból; előnézeti telepítés minden más ágból vagy pull requestből |
| **Cron** | Időzített, automatikusan futó feladat (pl. naponta 06:00 UTC-kor) |
| **`supabase link`** | A helyi projektet összeköti a felhőprojekttel |
| **`db push`** | A helyi migrációkat lefuttatja a felhőadatbázison |
| **Füstteszt (smoke test)** | Gyors ellenőrzés a telepítés után, hogy a fő funkciók működnek-e |
| **DNS** | Az a rendszer, amely a domainnevet a szerver címére fordítja |

## 7. A létrehozandó fájlok listája

| Fájl | Tartalom |
|---|---|
| `vercel.json` | Cron-definíció |
| `src/app/api/cron/daily-refresh/route.ts` | Napi frissítés (CRON_SECRET-ellenőrzéssel, kvótatudatosan) |
| `scripts/backup.ps1` | Heti mentés (séma + adat) a felhasználó Dokumentumok mappájába – **nem a repositoryba** |
| `docs/project/OPERATIONS_RUNBOOK.md` | Üzemeltetési kézikönyv (incidens, kulcsrotáció, visszaállítás) |
| `docs/project/PROJECT_STATUS.md`, `CHANGELOG.md` | v1.0.0 |

## 8. A fájlok és mappák pontos helye

`vercel.json` és `scripts/` a gyökérben; a mentések helye: `%USERPROFILE%\Documents\StockEtfBackups\` (a projekten kívül).

## 9. Részletes, lépésenkénti útmutató

1. **T-13-01** Supabase felhőprojekt létrehozása (Dashboard → New project, régió: EU – pl. Frankfurt; erős adatbázis-jelszó a saját jelszókezelődbe).
2. **T-13-02** **Jóváhagyás után:** `npx supabase link --project-ref <ref>` és `npx supabase db push`; a seed csak a referenciaadatokat tölti be (pénznemek, tőzsdék, szolgáltatók).
3. **T-13-03** Auth: Site URL = az éles cím; Redirect URL-ek; saját fiók létrehozása; ezután a **nyilvános regisztráció kikapcsolása**.
4. **T-13-04** GitHub privát repository → Vercel „Import Project” → a környezeti változók felvétele ([12_DEPLOYMENT.md 4. fejezet](../12_DEPLOYMENT.md#4-környezeti-változók-élesben)) → az első telepítés **jóváhagyással**.
5. **T-13-05** Cron: a `vercel.json` (12.1) + `CRON_SECRET`; a Hobby-csomag cron-korlátainak ellenőrzése a Vercel dokumentációjában.
6. **T-13-06** Opcionális domain: Vercel → Domains → a DNS-rekordok beállítása a regisztrátornál.
7. **T-13-07** Füstteszt a [12_DEPLOYMENT.md 5. fejezet](../12_DEPLOYMENT.md#5-élesítési-folyamat-összefoglaló) 7. pontja szerint; a jegyzőkönyv a `DEVELOPMENT_LOG.md`-be kerül.
8. **T-13-08** Monitorozás: Vercel Logs, Supabase Logs, az alkalmazás adatforrás-állapota; elavultadat-figyelmeztetés 48 óra után.
9. **T-13-09** Mentés (`scripts/backup.ps1`) + visszaállítási próba egy **külön** teszt Supabase-projektbe (utána a tesztprojekt törölhető – a törlés előtt jóváhagyást kérünk).
10. **T-13-10** Karbantartási rend ([12_DEPLOYMENT.md 8. fejezet](../12_DEPLOYMENT.md#8-karbantartási-rend)) + runbook + v1.0.0 a CHANGELOG-ban; fáziszáró összefoglaló.

## 10. Minden szükséges terminálparancs

```powershell
# Supabase összekötés és migráció (CSAK jóváhagyás után)
npx supabase login
npx supabase link --project-ref <projekt-ref>
npx supabase db push --dry-run      # először csak megmutatja, mi futna le
npx supabase db push

# Titkok keresése a Git-historyban feltöltés előtt
git log -p | Select-String -Pattern 'sk-|AIza|sb_secret_|service_role' | Select-Object -First 5

# Feltöltés a privát GitHub-repositoryba (jóváhagyás után)
git remote add origin https://github.com/<felhasználó>/stock-etf-analyzer.git
git push -u origin main

# Mentés
powershell -ExecutionPolicy Bypass -File .\scripts\backup.ps1
```

## 11. A terminálparancsok részletes magyarázata

| Parancs | Magyarázat |
|---|---|
| `npx supabase login` | Böngészős bejelentkezés a Supabase CLI-be (a token a gépen marad) |
| `npx supabase link --project-ref` | A felhőprojekt azonosítójával összeköti a helyi projektet |
| `db push --dry-run` | Megmutatja, mely migrációk futnának le, de nem futtat semmit |
| `git log -p \| Select-String …` | Kulcsmintákat keres a teljes Git-historyban; ha van találat, **nem** szabad feltölteni, és a kulcsot vissza kell vonni |
| `git push -u origin main` | Feltölti a `main` ágat a GitHubra |

## 12. A szükséges kód

### 12.1. `vercel.json` (vázlat)

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "crons": [{ "path": "/api/cron/daily-refresh", "schedule": "0 6 * * 1-5" }]
}
```

### 12.2. Cron-végpont (vázlat)

```ts
// src/app/api/cron/daily-refresh/route.ts
import { timingSafeEqual } from 'node:crypto';

export async function GET(request: Request) {
  const expected = `Bearer ${process.env.CRON_SECRET ?? ''}`;
  const actual = request.headers.get('authorization') ?? '';
  const valid = expected.length > 7 && actual.length === expected.length && timingSafeEqual(Buffer.from(actual), Buffer.from(expected));
  if (!valid) return new Response('Unauthorized', { status: 401 });
  // container.refreshPortfolioAndWatchlist(): kvótatudatos sorrend (portfólió → figyelőlista), FX, napló-takarítás (90 nap)
  return Response.json({ ok: true });
}
```

> A Vercel Cron a `CRON_SECRET`-et `Authorization: Bearer …` fejlécben küldi – ezt a Phase 13 elején a Vercel dokumentációjában ellenőrizni kell.

### 12.3. `scripts/backup.ps1` (vázlat)

```powershell
$ErrorActionPreference = 'Stop'
$target = Join-Path $HOME 'Documents\StockEtfBackups'
New-Item -ItemType Directory -Force -Path $target | Out-Null
$stamp = Get-Date -Format 'yyyyMMdd_HHmm'
npx supabase db dump --linked -f (Join-Path $target "schema_$stamp.sql")
npx supabase db dump --linked --data-only -f (Join-Path $target "data_$stamp.sql")
Get-ChildItem $target | Sort-Object LastWriteTime -Descending | Select-Object -First 4 Name, Length, LastWriteTime
```

## 13. A kód részletes, kezdőknek szóló magyarázata

- A **`vercel.json`** cronja munkanapokon 06:00 UTC-kor hívja a végpontot (a pontos korlátokat a Hobby-csomag szabja meg).
- A **cron-végpont** csak a helyes titokkal fut le. A `timingSafeEqual` állandó idejű összehasonlítás, így időméréssel nem lehet kitalálni a titkot.
- A **mentési szkript** a projekten kívüli mappába ment, így a mentés véletlenül sem kerülhet a Gitbe.

## 14. A komponensek közötti kapcsolat

```text
GitHub (privát) ──push──► Vercel build ──► Production (Next.js) ──► Supabase (EU) + külső API-k
Vercel Cron ──► /api/cron/daily-refresh ──► RefreshInstrumentData (kvótatudatosan)
scripts/backup.ps1 ──► supabase db dump ──► Dokumentumok\StockEtfBackups
```

## 15. A hibakezelés

| Helyzet | Teendő |
|---|---|
| A build elbukik Vercelen | Build-napló → helyben `npm run build` ugyanazzal a Node-verzióval |
| Hiányzó env élesben | Az `env.ts` hibája megnevezi a változót → felvétel a Vercelben → újratelepítés |
| A Supabase projekt szüneteltetve | Dashboard → Restore; utána füstteszt |
| Kiszivárgott kulcs | Azonnali visszavonás a szolgáltatónál → új kulcs a Vercelben → újratelepítés → bejegyzés a naplóba |
| A cron nem fut | Vercel → Cron Jobs napló; a `CRON_SECRET` egyezése |

## 16. Tesztelési útmutató

| # | Ellenőrzés | Elvárt |
|---|---|---|
| 1 | Füstteszt (bejelentkezés, keresés, részvény, ETF, tranzakció, AI/tartalék, sötét mód, mobil) | minden PASS |
| 2 | Regisztráció kikapcsolva | új fiók nem hozható létre |
| 3 | Cron-végpont titok nélkül | 401 |
| 4 | Biztonsági fejlécek élesben | megvannak (DevTools → Network → Headers) |
| 5 | Mentés + visszaállítási próba | a tesztprojektben az adatok egyeznek |

## 17. A várt eredmény

Az alkalmazás élesben fut, csak a saját fiókoddal érhető el, naponta frissül, mentésekkel és dokumentált karbantartási renddel. A verzió: v1.0.0.

## 18. Gyakori hibák és megoldásuk

| Hiba | Megoldás |
|---|---|
| Bejelentkezés után rossz címre irányít | A Supabase Auth Site URL / Redirect URL beállítása |
| `db push`: „migration history mismatch” | Ne erőltesd; nézd meg: `npx supabase migration list`, és jelezd a helyzetet |
| A cron nem talál adatot | A napi kvóta elfogyott, vagy a TTL miatt minden friss volt – nézd meg a `data_update_logs` táblát |

## 19. Ellenőrzőlista

- [ ] Supabase élesben, migrációk lefutva (jóváhagyással), regisztráció kikapcsolva.
- [ ] Vercel élesben, env-ek felvéve, build zöld.
- [ ] Cron működik és védett.
- [ ] Füstteszt-jegyzőkönyv.
- [ ] Mentés + visszaállítási próba dokumentálva.
- [ ] Runbook, karbantartási rend, CHANGELOG v1.0.0.

## 20. Definition of Done

A 19. fejezet teljesül, minden jóváhagyásköteles lépés jóváhagyással történt, a füstteszt PASS, a `PROJECT_STATUS.md` „Élesben – karbantartás” állapotot mutat, és a felhasználó megkapta a projektzáró összefoglalót.

## 21. A következő fázis előkészítése

Az MVP után a post-MVP backlog ([02_PRODUCT_REQUIREMENTS.md 8.2](../02_PRODUCT_REQUIREMENTS.md#82-post-mvp-későbbi-bővítés)) priorizálása a felhasználóval, és a negyedéves felülvizsgálatok (adatforrás-feltételek, TypeScript 7, függőségek) ütemezése.
