# 11 – Biztonság és adatvédelem

| Mező | Érték |
|---|---|
| Dokumentum verziója | 1.0 |
| Utolsó frissítés | 2026-12-19 |
| Hatókör | Személyes használatú webalkalmazás, többfelhasználós biztonsági modellel |

## 1. Védendő értékek

| Érték | Miért fontos? |
|---|---|
| Portfólió- és tranzakcióadatok | Személyes pénzügyi adat |
| API-kulcsok (adat- és AI-szolgáltatók, Supabase secret kulcs) | Visszaéléssel költséget vagy kvótavesztést okozhatnak, illetve adatokhoz adhatnak hozzáférést |
| Felhasználói fiók | Hozzáférés minden személyes adathoz |
| Adatintegritás | Hamis adat → hibás befektetési döntés |

## 2. Fenyegetésmodell (STRIDE, egyszerűsített)

| Fenyegetés | Példa | Védekezés |
|---|---|---|
| **S**poofing (megszemélyesítés) | Más nevében való bejelentkezés | Supabase Auth, erős jelszó, nyilvános regisztráció kikapcsolva, opcionális MFA |
| **T**ampering (manipuláció) | Más portfóliójába beírás | RLS + összetett idegen kulcs; szerveroldali Zod-validálás |
| **R**epudiation (letagadás) | „Nem én rögzítettem” | `created_at`/`updated_at`, adatfrissítési napló |
| **I**nformation disclosure (adatszivárgás) | API-kulcs a böngészőben; más felhasználó adatai | `server-only`, nincs `NEXT_PUBLIC_` titok, RLS, naplóban nincs titok |
| **D**enial of service (túlterhelés) | Kvóta kimerítése sok kéréssel | Felhasználónkénti rate limit, kvótatábla, cache |
| **E**levation of privilege (jogosultság-emelés) | Secret kulcs megszerzése | A kulcs csak a szerveren él; a Vercel környezeti változói között titkosítva |

## 3. Kötelező intézkedések

### 3.1. Titokkezelés

- A titkok a `.env.local` fájlban (fejlesztés) és a Vercel környezeti változóiban (éles) vannak, **soha nem** a forráskódban, a Gitben, a naplóban vagy a dokumentációban.
- A `.env.example` csak a változóneveket tartalmazza, üres értékkel.
- `NEXT_PUBLIC_` előtag csak nem titkos értéken: a Supabase URL-jén és a publishable kulcson, amely RLS-sel védett.
- A szerveroldali modulok első sora: `import 'server-only';`. Ha ilyen modul kliensoldali kódba kerülne, a build hibát ad.
- Az `src/infrastructure/config/env.ts` induláskor Zod-dal validálja a környezeti változókat; hiányzó kötelező változónál érthető hibával áll le, a változó **értékét nem írja ki**.
- A `.claude/settings.json` megtiltja, hogy Claude Code olvassa vagy írja a `.env*` fájlokat.

### 3.2. Hitelesítés és jogosultság

- Supabase Auth (e-mail + jelszó). A saját fiók létrehozása után a **nyilvános regisztráció kikapcsolandó** (Supabase Dashboard → Authentication → Sign In / Providers → „Allow new users to sign up” kikapcsolása; a pontos menüt a Phase 04/13-ban ellenőrizzük).
- Munkamenet: `@supabase/ssr` sütik; a `src/proxy.ts` frissíti a tokent. Szerveroldalon a felhasználó azonosítására `supabase.auth.getClaims()` szolgál, amely ellenőrzi a token aláírását. A `getSession()` szerveroldali kódban nem megbízható, ezért ott tilos.
- A Supabase ajánlása szerint a `createServerClient` és a `getClaims()` hívás között nem futhat más kód a proxyban.
- Minden Server Action és Route Handler a műveletek előtt ellenőrzi a felhasználót.
- RLS minden táblán ([05_DATABASE_DESIGN.md 7. fejezet](05_DATABASE_DESIGN.md#7-row-level-security)); a megosztott piaci adatot csak a szerver írhatja a secret kulccsal.

### 3.3. Bemenetvalidálás

- Minden külső bemenet (űrlap, URL-paraméter, Route Handler törzs, feltöltött fájl, **külső API-válasz**) Zod-sémán megy át.
- Az URL-ben lévő `instrumentId` UUID-formátumú; érvénytelen azonosítónál 404.
- Keresőkifejezés: legfeljebb 64 karakter, a vezérlőkaraktereket eltávolítjuk.

### 3.4. Fájlfeltöltés (ETF holdings import)

- Méretkorlát 5 MB; engedélyezett kiterjesztés `.csv`, `.xlsx`; tartalomalapú ellenőrzés (nem csak kiterjesztés).
- A fájlt a szerver a memóriában dolgozza fel; csak a validált sorok, a fájl SHA-256 hash-e és a neve tárolódik, maga a fájl nem.
- Képletinjekció (CSV injection) elleni védelem exportnál: a `=`, `+`, `−`, `@` karakterrel kezdődő cellák elé `'` kerül.
- Sorszám-korlát (pl. 20 000 sor), időkorlát.

### 3.5. Webes támadások

| Támadás | Védekezés |
|---|---|
| XSS (kártékony szkript beszúrása) | A React alapból escape-el; `dangerouslySetInnerHTML` tilos; az AI-válasz egyszerű szövegként jelenik meg (Markdown-renderelés nincs, vagy csak szanitizált) |
| CSRF (kéréshamisítás) | A Server Actionök beépített Origin-ellenőrzése; a Route Handlerek csak `POST`/JSON-t és munkamenetet fogadnak el |
| SSRF (szerver rávétele tetszőleges URL hívására) | Fix szolgáltatói alap-URL-ek; felhasználó által megadott URL-t a szerver **nem** hív meg (a `source_url` csak tárolt szöveg) |
| Clickjacking | `X-Frame-Options: DENY` / `frame-ancestors 'none'` |
| Fejlécek | `Content-Security-Policy` (Phase 12-ben hangolva), `Referrer-Policy: strict-origin-when-cross-origin`, `X-Content-Type-Options: nosniff`, `Permissions-Policy` |
| Nyílt átirányítás | Bejelentkezés utáni `next` paraméter csak relatív, belső útvonal lehet |

### 3.6. Rate limiting

- Felhasználónként: kézi adatfrissítés legfeljebb 30/óra, AI-elemzés legfeljebb 30/nap, keresés legfeljebb 60/perc.
- Szolgáltatónként: a `provider_quota_usage` tábla ([05_DATABASE_DESIGN.md 8. fejezet](05_DATABASE_DESIGN.md#8-adatbázis-függvények-és-triggerek)).
- A cron-végpontot (`/api/cron/daily-refresh`) a `CRON_SECRET` fejléc védi (a Vercel Cron ezt automatikusan küldi; ellenőrizendő a Phase 13-ban).

### 3.7. Naplózás

- Strukturált (JSON) szerveroldali napló: időbélyeg, szint, modul, esemény, időtartam, hibakód.
- **Tilos naplózni:** API-kulcsot, sütit, tokent, jelszót, e-mailt, teljes AI-pillanatképet, tranzakciós adatot.
- A külső API-válaszok csak rövidítve, titkok nélkül naplózhatók.

### 3.8. Függőségek

- Pontos verziók (`save-exact`), `package-lock.json` verziókezelve.
- `npm audit` minden fázis végén. Kritikus vagy magas sérülékenységnél a fázis nem zárható le jóváhagyott kivétel nélkül.
- Havi függőségfrissítés a Phase 13 karbantartási rendje szerint.

## 4. Adatvédelem

- Az alkalmazás csak a működéshez szükséges személyes adatot tárolja: e-mail (Auth), megjelenítési név, beállítások, portfólióadat.
- Az AI-szolgáltatók személyes azonosítót nem kapnak; pozíció- vagy portfólióadatot csak kifejezett engedéllyel és relatív formában ([08_AI_ANALYSIS.md 3. fejezet](08_AI_ANALYSIS.md#3-adatvédelmi-szabályok)).
- A felhasználó exportálhatja a tranzakcióit (CSV), és törölheti a fiókját. Törléskor a felhasználói táblák kaszkádolva törlődnek.

## 5. Biztonsági ellenőrzőlista (Phase 12 security review)

- [ ] Nincs titok a repositoryban (`git log -p` keresés kulcsmintákra, pl. `sk-`, `AIza`, `sb_secret`).
- [ ] Minden tábla RLS-sel védett (`select relname, relrowsecurity from pg_class …`).
- [ ] RLS-tesztek PASS.
- [ ] Nincs `NEXT_PUBLIC_` titok; a kliens bundle-ben nincs szerveroldali modul.
- [ ] `npm audit`: nincs kritikus vagy magas sérülékenység.
- [ ] A biztonsági fejlécek élesben megvannak (ellenőrzés a böngésző fejlesztői eszközeivel).
- [ ] A nyilvános regisztráció ki van kapcsolva.
- [ ] A feltöltés-validálás teszteken átment (túl nagy fájl, rossz típus, rosszindulatú cellák).
- [ ] A cron-végpont titok nélkül 401-et ad.
