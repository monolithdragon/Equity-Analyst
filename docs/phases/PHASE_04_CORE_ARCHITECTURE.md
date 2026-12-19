# PHASE 04 – Core Architecture (rétegek, domain-típusok, Supabase, Auth, RLS)

| Mező | Érték |
|---|---|
| Fázis | 04 |
| Státusz | **REVIEW** (2026-12-19: minden ellenőrzés PASS; a commit a felhasználó jóváhagyására vár) |
| Becsült idő | 8–12 óra |
| Dokumentum állapota | Végrehajtva (2026-12-19). A 12. fejezet kódrészletei vázlatok; a tényleges kódot és az eltéréseket a 18. fejezet „Végrehajtási eltérések” táblája rögzíti ([ADR-0014](../adr/ADR-0014-reference-data-in-migrations.md)). Igazságforrás: a `src/` és a `supabase/` tényleges fájljai |
| Backlog | T-04-01 … T-04-12 |
| Kapcsolódó | [04_SYSTEM_ARCHITECTURE.md](../04_SYSTEM_ARCHITECTURE.md) · [05_DATABASE_DESIGN.md](../05_DATABASE_DESIGN.md) · [11_SECURITY.md](../11_SECURITY.md) · ADR-0001, 0004, 0010 |

## 1. Fázis célja

A rétegzett architektúra alapjainak lerakása: domain-alaptípusok (pontos decimális szám, pénz, mértékegység, időszak, adatpont provenance-szel,
számítási eredmény), application-hibatípusok és -portok, validált környezeti változók, HTTP-kliens, rétegszabályok ESLinttel,
helyi Supabase, az első migráció (profilok + RLS), bejelentkezés és a Next.js 16 Proxy.

## 2. Mit fogunk elkészíteni?

- `src/domain/shared/`: `decimal.ts`, `money.ts`, `currency.ts`, `unit.ts`, `period.ts`, `data-point.ts`, `calc-result.ts`, `errors.ts`.
- `src/application/errors.ts` (AppError-hierarchia) és `src/application/ports/*.ts` (interfészek a 04-es dokumentum 6. fejezete szerint).
- `src/infrastructure/config/env.ts` (Zod), `src/infrastructure/http/fetch-json.ts` (időkorlát, újrapróbálás, hibaleképezés).
- ESLint rétegszabályok (`no-restricted-imports`).
- Supabase CLI, `supabase/config.jsonc`, helyi indítás Dockerrel; M01 migráció (`core_profiles`, a pénznemekkel együtt – ADR-0014) és seed.
- `src/infrastructure/db/supabase/{server-client,browser-client,admin-client,update-session}.ts`, `src/proxy.ts`.
- `/login` oldal, bejelentkezési és kijelentkezési Server Action; a felhasználói menü a felső sávban.
- `src/server/container.ts` (kompozíciós gyökér váza).
- Tesztek: domain unit, env, HTTP-kliens (helyettesített `fetch`), pgTAP RLS-teszt, E2E (átirányítás, bejelentkezés).

## 3. Miért van szükség erre?

Minden későbbi fázis ezekre a típusokra és határokra épít. Ha a pénz típusa vagy a hibakezelés később változna, az egész kódbázist érintené.
A bejelentkezés és az RLS nélkül a portfólió adatai nem lennének védettek.

## 4. Előfeltételek

- A Phase 03 DONE.
- A Docker Desktop fut (`docker info` hiba nélkül).
- Elolvasva: [04_SYSTEM_ARCHITECTURE.md](../04_SYSTEM_ARCHITECTURE.md) 2., 5., 6., 11–12. fejezet; [05_DATABASE_DESIGN.md](../05_DATABASE_DESIGN.md) 1., 6–8. fejezet.

## 5. Szükséges programok és eszközök

| Csomag | Verzió (2026-12-19) | Típus |
|---|---|---|
| `decimal.js` | 10.6.0 | futásidő |
| `zod` | 4.6.7 | futásidő |
| `@supabase/supabase-js` | 2.120.1 | futásidő |
| `@supabase/ssr` | 0.12.7 | futásidő |
| `server-only` | 0.0.1 | futásidő |
| `supabase` (CLI) | 3.7.0 | fejlesztői |
| Docker Desktop | aktuális | a helyi Supabase konténereihez |

## 6. Új fogalmak magyarázata

| Fogalom | Magyarázat |
|---|---|
| **Port / adapter** | A port egy interfész („mit kell tudni”), az adapter a konkrét megvalósítás („hogyan”) – pl. `CurrencyExchangeProvider` ↔ Frankfurter-adapter |
| **Kompozíciós gyökér** | Az egyetlen hely, ahol eldől, melyik port melyik adapterrel működik (`src/server/container.ts`) |
| **Migráció** | Verziózott SQL-fájl, amely az adatbázis szerkezetét módosítja |
| **Seed** | Kezdő referenciaadatok (pl. pénznemek) betöltése |
| **RLS policy** | Szabály, amely megmondja, ki melyik sort láthatja/módosíthatja |
| **pgTAP** | Tesztelési keretrendszer SQL-hez (`npx supabase test db`) |
| **Proxy (`src/proxy.ts`)** | Minden kérés előtt fut: frissíti a munkamenet-sütit, és átirányítja a nem bejelentkezett kéréseket |
| **`getClaims()`** | A Supabase szerveroldali függvénye: ellenőrzi a bejelentkezési token aláírását |
| **Discriminated union** | TypeScript-minta: `{ ok: true, … } | { ok: false, … }` – az `ok` mező alapján a fordító tudja, melyik ág érvényes |

## 7. A létrehozandó fájlok listája

| Terület | Fájlok |
|---|---|
| Domain | `src/domain/shared/{decimal,money,currency,unit,period,data-point,calc-result,errors}.ts` + `*.test.ts` |
| Application | `src/application/errors.ts`, `src/application/ports/{instrument-search-provider,market-data-provider,financial-statements-provider,etf-data-provider,currency-exchange-provider,ai-analysis-provider,provider-result,clock}.ts` |
| Infrastruktúra | `src/infrastructure/config/env.ts`, `src/infrastructure/http/fetch-json.ts`, `src/infrastructure/db/supabase/{server-client,browser-client,admin-client,update-session}.ts` |
| Next.js | `src/proxy.ts`, `src/app/(auth)/login/page.tsx`, `src/features/auth/{login-form.tsx,actions.ts}`, `src/components/layout/user-menu.tsx` |
| Szerver | `src/server/container.ts` |
| Supabase | `supabase/config.jsonc` (CLI generálja), `supabase/migrations/<időbélyeg>_core_profiles.sql`, `supabase/seed.sql`, `supabase/tests/rls_profiles.test.sql` |
| Konfiguráció | `eslint.config.mjs` (rétegszabályok), `package.json` (szkriptek: `db:start`, `db:stop`, `db:reset`, `db:types`, `test:db`) |
| E2E | `e2e/auth.spec.ts` |

## 8. A fájlok és mappák pontos helye

A [04_SYSTEM_ARCHITECTURE.md 3. fejezet](../04_SYSTEM_ARCHITECTURE.md#3-mappastruktúra-célállapot) mappastruktúrája szerint.

## 9. Részletes, lépésenkénti útmutató

1. **T-04-01 Csomagok:** „A” blokk.
2. **T-04-02 Domain-típusok:** a 12.1–12.3 kód; először a tesztek (TDD: piros → zöld).
3. **T-04-03 Application-hibák és -portok:** a 04-es dokumentum 6. fejezetének interfészei, a 12.4 hibatípusokkal.
4. **T-04-04 Env-validálás:** 12.5. A `.env.local`-ba a 7. lépés után kerülnek a Supabase-értékek.
5. **T-04-05 HTTP-kliens:** 12.6 + tesztek helyettesített `fetch`-csel.
6. **T-04-06 ESLint-rétegszabályok:** 12.7; ellenőrzés: egy szándékosan rossz import (`src/domain`-ből a `next`-re) lint-hibát ad, utána töröld.
7. **T-04-07 Supabase:** „B” blokk. A projekt a **553xx** portokat használja (API: `http://127.0.0.1:55321`, Studio: http://127.0.0.1:55323), hogy más helyi Supabase-projekttel párhuzamosan fusson. Az `npx supabase status -o env` kiírja az API URL-t és a publishable (régebbi CLI-nél: anon) kulcsot, valamint a secret (service_role) kulcsot. **Te** másold be ezeket a `.env.local`-ba (`NEXT_PUBLIC_SUPABASE_URL` = `API_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = `PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` = `SECRET_KEY`). A kulcsokat ne másold chatbe.
8. **T-04-08 M01 migráció és seed:** „C” blokk; a migráció tartalma a 05-ös dokumentum 5.1, 6. (`profiles`), 7. és 8. fejezete. A seed a pénznemeket tölti be.
9. **T-04-09 Supabase-kliensek és Proxy:** a Supabase hivatalos Next.js-útmutatója szerint (https://supabase.com/docs/guides/auth/server-side/nextjs); vázlat: 12.8.
10. **T-04-10 Bejelentkezés:** saját felhasználó létrehozása a helyi Studióban (http://127.0.0.1:55323 → Authentication → Add user, „Auto Confirm User”, jelszó ≥ 12 karakter; a nyilvános regisztráció ki van kapcsolva). Az E2E-tesztfelhasználót a Playwright `setup` lépése hozza létre; `/login` oldal, Server Action, kijelentkezés.
11. **T-04-11 Kompozíciós gyökér:** 12.9 váz.
12. **T-04-12 Tesztek és commit:** „D” és „E” blokk.

## 10. Minden szükséges terminálparancs

```powershell
# --- A) Csomagok ---
npm install --save-exact decimal.js@10.6.0 zod@4.6.7 @supabase/supabase-js@2.120.1 @supabase/ssr@0.12.7 server-only@0.0.1
npm install --save-dev --save-exact supabase@3.7.0

# --- B) Helyi Supabase ---
npx supabase init
npx supabase start          # első indításkor letölti a Docker-képeket (több perc)
npx supabase status

# --- C) Migráció, seed, típusok ---
npx supabase migration new core_profiles
npx supabase db reset       # FIGYELEM: a HELYI adatbázist újraépíti (helyi adat törlődik)
npx supabase gen types typescript --local | Out-File -Encoding utf8 src\infrastructure\db\database.types.ts

# --- D) Tesztek ---
npm run verify
npx supabase test db
npm run test:e2e
npm run build

# --- E) Commit ---
git add .
git commit -m "feat: core architecture, Supabase auth and RLS foundation"
```

## 11. A terminálparancsok részletes magyarázata

| Parancs | Magyarázat |
|---|---|
| `npx supabase init` | Létrehozza a `supabase/` mappát és a `config.jsonc`-t (CLI 3.7) |
| `npx supabase start` | Dockerben elindítja a helyi Postgres-t, Auth-ot, Studiót (http://127.0.0.1:55323). Az első indítás a migrációt és a seedet is lefuttatja |
| `npx supabase status` | Kiírja a helyi URL-eket és kulcsokat (csak helyi fejlesztéshez valók) |
| `npx supabase migration new core_profiles` | Üres, időbélyeges migrációs fájlt hoz létre |
| `npx supabase db reset` | A **helyi** adatbázist nulláról újraépíti a migrációkból és a seedből |
| `npx supabase gen types typescript --local` | TypeScript-típusokat generál a táblákból. Az `Out-File -Encoding utf8` azért kell, mert a PowerShell 5.1 `>` operátora UTF-16 kódolással írna |
| `npx supabase test db` | Lefuttatja a `supabase/tests/*.sql` pgTAP-teszteket |

## 12. A szükséges kód

### 12.1. `src/domain/shared/decimal.ts`

```ts
import Decimal from 'decimal.js';

/** A projekt egyetlen Decimal-konfigurációja: 34 értékes jegy, banki kerekítés a belső műveleteknél. */
export const D = Decimal.clone({ precision: 34, rounding: Decimal.ROUND_HALF_EVEN, toExpNeg: -40, toExpPos: 40 });
export type Dec = InstanceType<typeof D>;

const DECIMAL_STRING = /^-?\d+(\.\d+)?$/;

/** Szöveg → Decimal. Hibás bemenetnél kivételt dob – a határon (adapter, űrlap) kell meghívni, Zod-validálás után. */
export function dec(value: string | Dec): Dec {
  if (typeof value === 'string' && !DECIMAL_STRING.test(value)) {
    throw new RangeError(`Érvénytelen decimális érték: "${value}"`);
  }
  return new D(value);
}

/** Decimal → szöveg a rétegek közötti átadáshoz (exponens nélkül). */
export function toDecimalString(value: Dec): string {
  return value.toFixed();
}
```

### 12.2. `src/domain/shared/calc-result.ts`

```ts
import type { Unit } from './unit';

export type CalcFailureReason =
  | 'MISSING_INPUT' | 'INVALID_INPUT' | 'ZERO_DENOMINATOR' | 'NEGATIVE_DENOMINATOR' | 'NEGATIVE_BASE'
  | 'NOT_MEANINGFUL' | 'CURRENCY_MISMATCH' | 'PERIOD_MISMATCH' | 'DISCOUNT_RATE_NOT_ABOVE_GROWTH' | 'NO_CONVERGENCE';

export interface CalcWarning { code: string; messageHu: string }
export type CalcInputs = Readonly<Record<string, string | null>>;

export type CalcResult<T> =
  | { ok: true; formulaId: string; value: T; unit: Unit; inputs: CalcInputs; warnings: CalcWarning[] }
  | { ok: false; formulaId: string; reason: CalcFailureReason; messageHu: string; inputs: CalcInputs; context?: string };

export const success = <T>(formulaId: string, value: T, unit: Unit, inputs: CalcInputs, warnings: CalcWarning[] = []): CalcResult<T> =>
  ({ ok: true, formulaId, value, unit, inputs, warnings });

export const failure = <T>(formulaId: string, reason: CalcFailureReason, messageHu: string, inputs: CalcInputs, context?: string): CalcResult<T> =>
  ({ ok: false, formulaId, reason, messageHu, inputs, ...(context ? { context } : {}) });
```

### 12.3. `src/domain/shared/money.ts` (részlet)

```ts
import { type Dec } from './decimal';
import { type CurrencyCode } from './currency';

export interface Money { readonly amount: Dec; readonly currency: CurrencyCode }

export function addMoney(a: Money, b: Money): Money | { error: 'CURRENCY_MISMATCH' } {
  if (a.currency !== b.currency) return { error: 'CURRENCY_MISMATCH' };
  return { amount: a.amount.plus(b.amount), currency: a.currency };
}
```

A többi fájl (`currency.ts`, `unit.ts`, `period.ts`, `data-point.ts`) a [04_SYSTEM_ARCHITECTURE.md 5. fejezet](../04_SYSTEM_ARCHITECTURE.md#5-központi-domain-típusok-vázlat--a-phase-04-ben-véglegesül) típusait valósítja meg.

### 12.4. `src/application/errors.ts`

```ts
export abstract class AppError extends Error {
  abstract readonly code: string;
  constructor(public readonly userMessageHu: string, options?: { cause?: unknown }) {
    super(userMessageHu, options);
    this.name = new.target.name;
  }
}
export class ValidationError extends AppError { readonly code = 'VALIDATION_ERROR'; }
export class NotFoundError extends AppError { readonly code = 'NOT_FOUND'; }
export class AuthorizationError extends AppError { readonly code = 'UNAUTHORIZED'; }
export class QuotaExceededError extends AppError { readonly code = 'QUOTA_EXCEEDED'; }
export class ExternalServiceError extends AppError { readonly code = 'EXTERNAL_SERVICE_ERROR'; }
```

### 12.5. `src/infrastructure/config/env.ts`

```ts
import 'server-only';
import { z } from 'zod';

const ServerEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(20),
  SUPABASE_SECRET_KEY: z.string().min(20),
  DATA_PROVIDER_MODE: z.enum(['live', 'fixture']).default('live'),
  // A Phase 06/10 változói itt még opcionálisak; a saját fázisukban válnak kötelezővé.
  SEC_USER_AGENT: z.string().optional(),
  ALPHA_VANTAGE_API_KEY: z.string().optional(),
});

export type ServerEnv = z.infer<typeof ServerEnvSchema>;

let cached: ServerEnv | undefined;

export function getServerEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = ServerEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    // CSAK a változók NEVÉT írjuk ki, az értéküket soha.
    const names = parsed.error.issues.map((issue) => issue.path.join('.')).join(', ');
    throw new Error(`Hiányzó vagy érvénytelen környezeti változó(k): ${names}. Lásd: .env.example`);
  }
  cached = parsed.data;
  return cached;
}
```

> A Zod 4 API-ját (pl. `z.url()`) a fázis elején a https://zod.dev alapján ellenőrizni kell.

### 12.6. `src/infrastructure/http/fetch-json.ts` (viselkedési specifikáció)

| Követelmény | Érték |
|---|---|
| Időkorlát | alapértelmezés 10 000 ms (`AbortSignal.timeout`) |
| Újrapróbálás | legfeljebb 2× hálózati hiba / 5xx / időtúllépés esetén; várakozás 500 ms, majd 1500 ms (+ véletlen 0–200 ms) |
| Nincs újrapróbálás | 4xx (kivéve 408), 429 |
| Kimenet | `{ ok: true, status, json: unknown }` vagy `{ ok: false, error: 'TIMEOUT' \| 'RATE_LIMITED' \| 'NOT_FOUND' \| 'UPSTREAM_ERROR' \| 'NETWORK_ERROR', status? }` |
| Napló | URL a **lekérdezési paraméterek nélkül** (a kulcs gyakran ott van), státusz, időtartam |

### 12.7. `eslint.config.mjs` – rétegszabályok (hozzáadandó blokkok)

```js
const layerRule = (patterns, message) => ({
  'no-restricted-imports': ['error', { patterns: [{ group: patterns, message }] }],
});

export const layerBoundaries = [
  {
    files: ['src/domain/**/*.ts'],
    rules: layerRule(
      ['@/application/*', '@/infrastructure/*', '@/server/*', '@/app/*', '@/features/*', '@/components/*', '@/lib/*', 'react', 'react-dom', 'next', 'next/*', '@supabase/*', 'zod'],
      'A domain réteg tiszta TypeScript: csak decimal.js-t és más domain-fájlt importálhat.',
    ),
  },
  {
    files: ['src/application/**/*.ts'],
    rules: layerRule(['@/infrastructure/*', '@/server/*', '@/app/*', '@/features/*', '@/components/*', 'react', 'next', 'next/*'],
      'Az application réteg nem függhet az infrastruktúrától és a megjelenítéstől.'),
  },
  {
    files: ['src/app/**/*.{ts,tsx}', 'src/features/**/*.{ts,tsx}', 'src/components/**/*.{ts,tsx}'],
    rules: layerRule(['@/infrastructure/*'], 'A megjelenítés a src/server/container.ts-en keresztül ér el adatot.'),
  },
];
// A meglévő konfigurációs tömb végére: ...layerBoundaries
```

### 12.8. Proxy és munkamenet (vázlat – a Supabase hivatalos mintája szerint véglegesítendő)

```ts
// src/proxy.ts
import type { NextRequest } from 'next/server';
import { updateSession } from '@/infrastructure/db/supabase/update-session';

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};
```

Az `updateSession` feladata: `createServerClient` a kérés sütijeivel → **azonnal** `supabase.auth.getClaims()` (közte más kód nem futhat) →
ha nincs érvényes felhasználó és az útvonal nem `/login` vagy `/auth/*`, átirányítás a `/login?next=<relatív útvonal>` címre → a frissített sütik visszaírása a válaszba.

> Kivétel a rétegszabály alól: a `src/proxy.ts` az infrastruktúrát közvetlenül importálja, mert a Next.js-konvenció a gyökérben várja. Ezt az ESLint-konfigurációban egy `files: ['src/proxy.ts']` kivétel engedi.

### 12.9. `src/server/container.ts` (váz)

```ts
import 'server-only';

/** Kompozíciós gyökér: itt dől el, melyik port melyik adapterrel működik. A Phase 06-tól bővül. */
export function createContainer() {
  return {
    // pl. searchInstruments: makeSearchInstruments({ repository, providers }),
  } as const;
}
```

### 12.10. M01 migráció – főbb elemek

A [05_DATABASE_DESIGN.md](../05_DATABASE_DESIGN.md) alapján: `create extension if not exists pgcrypto;` · enumok (a fázishoz szükségesek) · `currencies` + RLS (csak olvasás) ·
`profiles` + RLS (saját sor: select/update; insert csak triggerből) · `set_updated_at()` · `handle_new_user()` + trigger.

### 12.11. `supabase/tests/rls_profiles.test.sql` (pgTAP-vázlat)

```sql
begin;
select plan(3);
-- két felhasználó létrehozása az auth.users táblában (tesztsegédlettel), majd szerepkörváltás
-- 1) A felhasználó látja a saját profilját
-- 2) A felhasználó NEM látja B profilját
-- 3) A felhasználó NEM módosíthatja B profilját
select * from finish();
rollback;
```

## 13. A kód részletes, kezdőknek szóló magyarázata

- **`D` és `dec()`:** a `Decimal.clone` egy saját beállítású Decimal-„gyárat” ad; mindenhol ezt használjuk, hogy a pontosság egységes legyen. A `dec()` szövegből készít számot, és hibát ad, ha a szöveg nem szám.
- **`CalcResult`:** a képlet nem dob hibát, hanem visszaadja az okot. A felület így pontosan meg tudja írni, miért nem látható egy mutató („Nem értelmezhető – negatív EPS”).
- **`AppError`:** minden várt hiba felhasználónak szóló magyar üzenetet visz; a technikai ok a `cause`-ban marad, és csak a naplóba kerül.
- **`env.ts`:** az alkalmazás indulásakor ellenőrzi a beállításokat. Ha valami hiányzik, a hibaüzenet csak a változó **nevét** írja ki.
- **ESLint-rétegszabály:** ha valaki a domainből Reactet importálna, a `npm run lint` megállítja.
- **Proxy:** minden kérésnél frissíti a bejelentkezést. A `getClaims()` ellenőrzi a token aláírását, ezért szerveroldalon ez a megbízható azonosítás.

## 14. A komponensek közötti kapcsolat

```text
Böngésző → src/proxy.ts → updateSession (Supabase SSR) → oldal (Server Component)
                                                            └→ src/server/container.ts → use case (application)
                                                                   ├→ port ← adapter (infrastructure: http, db)
                                                                   └→ domain (Decimal, Money, CalcResult)
Login űrlap (Client) → Server Action → Supabase Auth → süti → redirect
```

## 15. A hibakezelés

- Hiányzó env → induláskor érthető hiba (a változó nevével).
- Supabase nem fut → a `/login` oldal `ErrorState`-et mutat: „Az adatbázis nem érhető el – fut a Docker és a `npx supabase start`?”.
- Hibás bejelentkezés → általános üzenet („Hibás e-mail-cím vagy jelszó”), nem árulja el, melyik volt hibás.
- A `next` paraméter csak `/`-rel kezdődő, `//` nélküli relatív útvonal lehet (nyílt átirányítás elleni védelem).

## 16. Tesztelési útmutató

| # | Teszt | Típus | Elvárt |
|---|---|---|---|
| 1 | `dec('1.005').toFixed(2)` banki kerekítéssel `1.00`, `dec('abc')` hibát dob | unit | PASS |
| 2 | `addMoney` azonos pénznemben összead, eltérőnél `CURRENCY_MISMATCH` | unit | PASS |
| 3 | `success`/`failure` helyes alakot ad | unit | PASS |
| 4 | `getServerEnv` hiányzó változónál a nevét írja ki, értéket nem | unit | PASS |
| 5 | `fetchJson`: időtúllépés, 429 (nincs újrapróbálás), 503 → 2 újrapróbálás | unit (helyettesített `fetch`) | PASS |
| 6 | Rétegszabály: tiltott import → lint-hiba | kézi | lint-hiba |
| 7 | RLS: B nem látja/módosítja A profilját | pgTAP | PASS |
| 8 | Kijelentkezve `/portfolio` → `/login` | E2E | PASS |
| 9 | Bejelentkezés → `/` (dashboard) | E2E | PASS |

## 17. A várt eredmény

Bejelentkezés nélkül csak a `/login` érhető el; bejelentkezés után az AppShell látszik, a felhasználói menüben kijelentkezéssel.
A domain-alaptípusok tesztelve vannak, a rétegszabályokat a lint kikényszeríti, a helyi adatbázisban a `profiles` tábla RLS-sel védett.

## 18. Gyakori hibák és megoldásuk

| Hiba | Megoldás |
|---|---|
| `npx supabase start`: „Cannot connect to the Docker daemon” | Indítsd el a Docker Desktopot, várd meg az „Engine running” állapotot |
| Porthiba (55321/55322 foglalt) | `npx supabase stop`, vagy a `config.jsonc`-ban más port |
| Végtelen átirányítás a `/login`-ra | A proxy `matcher`-e vagy a kivételek (`/login`, `/auth/*`) hibásak |
| „Auth session missing” Server Componentben | A szerveres klienst minden kérésben újra kell létrehozni (nem globális változóban) |
| `database.types.ts` olvashatatlan karakterek | A `>` UTF-16-ot írt – használd az `Out-File -Encoding utf8` formát |
| Típushiba a `z.url()`-nél | A Zod 4 API eltérhet: nézd meg a https://zod.dev oldalt |
| A `npx supabase start` hosszan áll, és egyetlen `supabase_*_Equity_Analyst` konténer sem indul | Egy másik helyi Supabase-projekt foglalja a portokat (`docker ps`). Ezért használ ez a projekt 553xx portokat; ha mégis ütközik, a `config.jsonc` portjait írd át |
| E2E: „Another next dev server is already running” | Ugyanabból a mappából már fut egy `npm run dev`. Vagy állítsd le (Ctrl+C), vagy használd: `$env:E2E_BASE_URL='http://localhost:3000'; npm run test:e2e` |
| Minden oldal HTTP 500, a naplóban „Hiányzó vagy érvénytelen környezeti változó(k)” | A `.env.local` Supabase-értékei hiányoznak: `npx supabase status -o env` → `API_URL`, `PUBLISHABLE_KEY`, `SECRET_KEY` |
| A `npm run test:db` „Bad plan” hibát ad | A `select plan(N)` száma nem egyezik az állítások számával |

**Végrehajtási eltérések (2026-12-19, tény):**

| # | Terv | Tényleges | Ok |
|---|---|---|---|
| 1 | `supabase/config.toml` | `supabase/config.jsonc` | A Supabase CLI 3.7.0 már JSONC-konfigurációt generál |
| 2 | Alapértelmezett portok (54321–54324) | 553xx portok (API 55321, DB 55322, Studio 55323, Mailpit 55324) | A gépen egy másik helyi Supabase-projekt foglalja az 543xx portokat; az első `supabase start` ezért elakadt |
| 3 | – | `config.jsonc`: `enable_signup: false`, `minimum_password_length: 12`; `realtime`, `storage`, `edge_runtime`, `analytics` kikapcsolva | Személyes alkalmazás; erősebb jelszó; nem használt szolgáltatások (az `analytics` Windows-on külön Docker-beállítást igényelne) |
| 4 | A seed tölti be a pénznemeket | A pénznemek (16, köztük `GBX` → `GBP`, 0,01) az M01 migrációban vannak; a `seed.sql` csak helyi tesztadatnak van fenntartva | A seed élesben nem fut le, a `profiles.base_currency` idegen kulcsa viszont igényli ([ADR-0014](../adr/ADR-0014-reference-data-in-migrations.md)) |
| 5 | M01: `pgcrypto`, közös enumok | Egyik sem | A `gen_random_uuid()` a PostgreSQL 13 óta beépített; az M01 egyik táblája sem használ enumot (az M02-vel jönnek) |
| 6 | RLS-policyk | RLS + kifejezett `revoke` / `grant`; a `profiles` táblán oszlopszintű `update`-jog (az `id` és az időbélyegek nem írhatók) | Ne függjünk a Supabase alapértelmezett jogosultságaitól |
| 7 | `src/features/auth/actions.ts` | `src/server/actions/auth.ts` (a megjelenítés innen importál) | A `features` réteg nem érheti el közvetlenül az infrastruktúrát; a 04-es dokumentum mappastruktúrája is ide teszi a Server Actionöket |
| 8 | – | `src/server/auth.ts`: `getCurrentUser()` (`React.cache`) + `requireUser()` | A Next.js 16 dokumentációja szerint a Proxy csak optimista ellenőrzés; a szerverkódnak is ellenőriznie kell |
| 9 | – | `src/lib/auth/paths.ts`: `sanitizeNextPath`, `isPublicPath`, `buildLoginPath` + 21 unit teszt | A nyílt átirányítás elleni védelem tisztán tesztelhető helyre került; a Proxy és a Server Action is ezt használja |
| 10 | 12.8: `setAll(cookiesToSet)` | `setAll(cookiesToSet, headers)` – a gyorsítótárazást tiltó fejlécek is a válaszba kerülnek; bejelentkezve a `/login` a dashboardra irányít | A `@supabase/ssr` 0.12 típusdokumentációja előírja (különben CDN a munkamenet-sütit más felhasználónak adhatná) |
| 11 | `signOut()` | `signOut({ scope: 'local' })` | Csak az adott eszköz munkamenete zárul le; a párhuzamos E2E-teszteket sem zavarja |
| 12 | 12.6: 5 hibakód | +`INVALID_RESPONSE` (nem JSON válasz), +`ABORTED` (a hívó megszakította); 204 → `json: null` | Ezeket nem szabad újrapróbálni, és nem hálózati hibák |
| 13 | 12.3: `addMoney` → `Money \| { error }` | `MoneyResult` diszkriminált unió (`ok: true/false`); + `subtractMoney`, `multiplyMoney`, `serializeMoney` | Egységes a `CalcResult`-tal |
| 14 | `dec()` → `RangeError` | `DomainValidationError` (a `RangeError` leszármazottja) | A domain saját hibatípusa (`errors.ts`), a terv tesztje így is teljesül |
| 15 | 12.5: `getServerEnv` | + `parseServerEnv` (tiszta függvény), az üres szöveg = „nincs megadva”, a `z.url()` csak `http(s)` | Tesztelhetőség; a `.env.local` üres sorai ne okozzanak hibát |
| 16 | 12.7: 3 rétegszabály | 5 réteg (+ `infrastructure`, `server`) és a domainben `no-restricted-globals` (`fetch`, `process`); a `src/proxy.ts`-hez nem kell kivétel (egyik minta sem illeszkedik rá) | Az architektúra 2. fejezetének táblája ezeket is előírja |
| 17 | – | `vitest.config.mts`: a `server-only` alias a csomag `empty.js` fájljára | A `server-only` a Next.js szerveroldali fordításán kívül kivételt dob |
| 18 | 1 E2E-fájl | `e2e/auth.setup.ts` (tesztfelhasználó admin API-val, **csak helyi** Supabase-címre) + `storageState`; `playwright.config.ts` a `.env.local`-t is betölti; `E2E_BASE_URL` → már futó dev szerver használata | Bejelentkezés után minden korábbi E2E-teszt is védett oldalt nyit meg; a Next.js 16 egy mappából nem enged két dev szervert |
| 19 | – | `eslint.config.mjs`: a `coverage/`, `playwright-report/`, `test-results/` és a generált `database.types.ts` kimarad | A lint a generált riportfájlokban figyelmeztetett |
| 20 | `db:types` PowerShell `Out-File`-lal | `npm run db:types` (a `>` az npm-szkriptben a `cmd.exe`-n fut, UTF-8 kimenet) | Nincs UTF-16-probléma; egyszerűbb parancs |
| 21 | pgTAP: 3 ellenőrzés | 13 ellenőrzés (trigger, alapdeviza, RLS bekapcsolva, saját/idegen olvasás és írás, `id` nem írható, beszúrás tiltva, CHECK, pénznemek olvasása/írása, anon) | Teljesebb lefedés |

## 19. Ellenőrzőlista

- [x] Domain-alaptípusok + tesztek; application-hibák és -portok.
- [x] Env-validálás, HTTP-kliens tesztekkel.
- [x] ESLint-rétegszabályok működnek (szándékosan rossz importokkal ellenőrizve, a próbafájlok törölve).
- [x] Helyi Supabase fut; M01 migráció és seed lefut (az első `supabase start` alkalmazta); típusok generálva.
- [x] Proxy, bejelentkezés, kijelentkezés működik.
- [x] pgTAP RLS-teszt PASS (13/13); E2E PASS (18/18); `npm run verify` és `build` PASS.
- [x] `.env.local` kitöltve (a felhasználó által), nincs commitolva (`.gitignore`).
- [ ] Commit (a felhasználó jóváhagyására vár).

## 20. Definition of Done

A 19. fejezet pontjai teljesülnek, minden teszt ténylegesen PASS, a [04_SYSTEM_ARCHITECTURE.md](../04_SYSTEM_ARCHITECTURE.md) és a [05_DATABASE_DESIGN.md](../05_DATABASE_DESIGN.md) eltérései frissítve, `docs/project/` frissítve, fáziszáró összefoglaló kész.

## 21. A következő fázis előkészítése

- Olvasd el a [06_FINANCIAL_FORMULAS.md](../06_FINANCIAL_FORMULAS.md) 0. fejezetét és a [PHASE_05_FINANCIAL_CALCULATIONS.md](PHASE_05_FINANCIAL_CALCULATIONS.md) dokumentumot.
- Készíts egy táblázatkezelő-munkafüzetet (Excel/LibreOffice) a tesztértékek független újraszámolásához (T-05-01).
