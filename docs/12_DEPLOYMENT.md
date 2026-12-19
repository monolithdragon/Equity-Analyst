# 12 – Élesítés és üzemeltetés

| Mező | Érték |
|---|---|
| Dokumentum verziója | 1.0 |
| Utolsó frissítés | 2026-12-19 |
| Megvalósítás | Phase 13 (a részletes, lépésenkénti útmutató: [phases/PHASE_13_DEPLOYMENT.md](phases/PHASE_13_DEPLOYMENT.md)) |

## 1. Célarchitektúra

```text
 Böngésző ──HTTPS──► Vercel (Hobby)                     ──► Supabase (Free)
                     ├─ Next.js 16 alkalmazás                ├─ PostgreSQL + RLS
                     ├─ Környezeti változók (titkok)          └─ Auth
                     └─ Vercel Cron (napi frissítés) ──► /api/cron/daily-refresh
                                         │
                                         └──► külső adat- és AI-szolgáltatók
```

## 2. Szolgáltatások és korlátaik (2026-12-19)

| Szolgáltatás | Csomag | Korlát / feltétel | Következmény |
|---|---|---|---|
| Vercel | Hobby | **Csak személyes, nem kereskedelmi használatra**; a használati keret túllépése szüneteltetést okozhat | Megfelel a személyes használatnak |
| Vercel Cron | Hobby | A Hobby csomag cron-korlátai (gyakoriság, darabszám) – **ELLENŐRIZENDŐ a Phase 13-ban** | Napi 1 futás a terv |
| Supabase | Free | 500 MB adatbázis/projekt; 2 aktív projekt; **1 hét alacsony aktivitás után szüneteltetés**; a szüneteltetett projekt 1 éven belül visszaállítható a Studióból | A napi cron rendszeres adatbázis-aktivitást is ad. A szüneteltetés elkerülését ez nem garantálja; szüneteltetéskor a Studióból kell visszaállítani |
| Supabase mentés | Free | A Free csomag automatikus mentéseinek elérhetősége – **ELLENŐRIZENDŐ** | Ezért saját, rendszeres `db dump` mentés |

## 3. Környezetek

| Környezet | Alkalmazás | Adatbázis | Kulcsok |
|---|---|---|---|
| Fejlesztés (local) | `npm run dev` – http://localhost:3000 | Helyi Supabase (Docker, `npx supabase start`) | `.env.local` |
| Teszt (CI/E2E) | `next build` + `next start`, fixture mód | Helyi Supabase | nincs valódi kulcs |
| Éles (production) | Vercel | Supabase felhőprojekt | Vercel Environment Variables |

Külön „staging” környezet nem szükséges (személyes használat). A kockázatos változtatás előtt a Vercel Preview Deployment ad próbalehetőséget.

## 4. Környezeti változók (élesben)

| Változó | Hol? | Titkos? |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Vercel | Nem |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Vercel | Nem (RLS védi) |
| `SUPABASE_SECRET_KEY` | Vercel | **Igen** |
| `SEC_USER_AGENT` | Vercel | Nem titok, de személyes adat (e-mail) |
| `ALPHA_VANTAGE_API_KEY`, `FMP_API_KEY`, `TWELVE_DATA_API_KEY`, `OPENFIGI_API_KEY` | Vercel | **Igen** |
| `GEMINI_API_KEY`, `GROQ_API_KEY` (opcionálisan `ANTHROPIC_API_KEY` stb.) | Vercel | **Igen** |
| `CRON_SECRET` | Vercel | **Igen** |
| `APP_BASE_URL` | Vercel | Nem |

> A Supabase kulcsneveket (publishable/secret) a Phase 04-ben a Supabase aktuális dokumentációja alapján ellenőrizzük;
> régebbi projekteknél „anon” és „service_role” kulcs a neve.

## 5. Élesítési folyamat (összefoglaló)

1. **Előfeltétel:** a Phase 12 minőségkapui PASS státuszúak.
2. Supabase felhőprojekt (régió: EU, pl. Frankfurt) → migrációk: `npx supabase link --project-ref <ref>` és `npx supabase db push` (**csak kifejezett jóváhagyással**).
3. Auth-beállítások: Site URL, Redirect URL-ek, nyilvános regisztráció kikapcsolása a saját fiók létrehozása után.
4. Vercel-projekt a Git-repositoryból (GitHub), környezeti változók felvétele, build.
5. Cron beállítása (`vercel.json`), `CRON_SECRET`.
6. Opcionális saját domain (Vercel → Domains) – a DNS-beállítást a domainregisztrátornál kell elvégezni.
7. **Füstteszt (smoke test) élesben:** bejelentkezés, keresés, egy részvény- és egy ETF-oldal, tranzakció rögzítése, AI-elemzés (vagy szabályalapú tartalék), sötét mód, mobilnézet.

## 6. Monitorozás

| Mit? | Hol? |
|---|---|
| Alkalmazáshibák, függvénynaplók | Vercel → Logs |
| Adatbázis, Auth-naplók | Supabase → Logs |
| Adatfrissítések sikeressége, kvóták | Alkalmazás → Beállítások → Adatforrások (a `data_update_logs` alapján) |
| Elavult adat | Dashboard-figyelmeztetés, ha az utolsó sikeres napi frissítés 48 óránál régebbi |

## 7. Mentés és visszaállítás

- **Heti** mentés helyben (PowerShell, a projektmappából; a jelszót a Supabase Dashboardból kell kimásolni, és a fájl **nem** kerülhet Gitbe):

```powershell
New-Item -ItemType Directory -Force "$HOME\Documents\StockEtfBackups" | Out-Null
$stamp = Get-Date -Format "yyyyMMdd"
npx supabase db dump --linked -f "$HOME\Documents\StockEtfBackups\schema_$stamp.sql"
npx supabase db dump --linked --data-only -f "$HOME\Documents\StockEtfBackups\data_$stamp.sql"
```

- Kiegészítésként a felületről letölthető a tranzakciók CSV-exportja.
- Visszaállítás: új/üres projektbe a séma, majd az adat betöltése. A lépések részletesen a Phase 13 dokumentumban; a visszaállítást a Phase 13-ban egyszer élesben is kipróbáljuk egy teszt-projekten.

## 8. Karbantartási rend

| Gyakoriság | Teendő |
|---|---|
| Hetente | Mentés; az adatfrissítési napló átnézése |
| Havonta | `npm outdated`, `npm audit`; biztonsági frissítések; a kvóták és az adatforrás-feltételek ellenőrzése |
| Negyedévente | A szolgáltatói feltételek (ToS) és az ingyenes keretek újraellenőrzése, a [07_DATA_SOURCES.md](07_DATA_SOURCES.md) frissítése; nagyobb verziófrissítések tervezése (pl. TypeScript 7) |
| Évente | A visszaállítás próbája; a kulcsok cseréje (rotáció) |

## 9. Incidenskezelés

1. Tünet rögzítése (mi, mikor, melyik oldal, hibaüzenet).
2. Vercel- és Supabase-naplók átnézése.
3. Ha egy adatforrás romlott el: az adapter letiltása a `data_providers.is_enabled` mezővel, ilyenkor a fallback lép életbe.
4. Ha kulcs szivárgott ki: a kulcs **azonnali visszavonása** a szolgáltatónál, új kulcs a Vercelben, majd újratelepítés.
5. Utólagos elemzés (postmortem) rövid jegyzetben a `docs/project/DEVELOPMENT_LOG.md` fájlban.
