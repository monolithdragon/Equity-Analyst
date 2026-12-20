import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { type NextRequest, NextResponse } from 'next/server';
import { getServerEnv } from '@/infrastructure/config/env';
import type { Database } from '@/infrastructure/db/database.types';
import {
  buildLoginPath,
  DEFAULT_AFTER_LOGIN_PATH,
  isApiPath,
  isPublicPath,
  LOGIN_PATH,
} from '@/lib/auth/paths';

/**
 * A Proxy munkamenet-kezelése (a Supabase hivatalos Next.js-mintája szerint):
 * 1. Supabase-kliens a kérés sütijeivel.
 * 2. AZONNAL `getClaims()` – ellenőrzi a token aláírását, és szükség esetén frissíti a munkamenetet.
 * 3. Nem bejelentkezett kérés védett útvonalra → átirányítás a /login oldalra (`next` paraméterrel).
 * 4. A frissített sütik (és a gyorsítótárazást tiltó fejlécek) visszaírása a válaszba.
 *
 * Ez csak „optimista” ellenőrzés: a szerveroldali kód (src/server/auth.ts) és az RLS is ellenőriz.
 */
export async function updateSession(request: NextRequest): Promise<NextResponse> {
  const env = getServerEnv();
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet)
            response.cookies.set(name, value, options);
          // A munkamenet-sütit beállító választ CDN / proxy nem tárolhatja (különben más felhasználó kaphatná meg).
          for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
        },
      },
    },
  );

  // Fontos: a kliens létrehozása és a getClaims() között más kód nem futhat.
  let isAuthenticated = false;
  try {
    const { data, error } = await supabase.auth.getClaims();
    isAuthenticated = !error && typeof data?.claims?.sub === 'string';
  } catch {
    // Az Auth-szolgáltatás nem érhető el → nem bejelentkezettként kezeljük; a /login oldal jelzi a hibát.
    isAuthenticated = false;
  }

  const { pathname, search } = request.nextUrl;

  if (!isAuthenticated && isApiPath(pathname)) {
    // API-hívás: nem átirányítás (azt a fetch nem tudná értelmezni), hanem 401 JSON magyar üzenettel.
    return unauthorizedKeepingCookies(response);
  }
  if (!isAuthenticated && !isPublicPath(pathname)) {
    return redirectKeepingCookies(request, buildLoginPath(pathname, search), response);
  }
  if (isAuthenticated && pathname === LOGIN_PATH) {
    return redirectKeepingCookies(request, DEFAULT_AFTER_LOGIN_PATH, response);
  }
  return response;
}

function unauthorizedKeepingCookies(source: NextResponse): NextResponse {
  const unauthorized = NextResponse.json(
    { error: 'Bejelentkezés szükséges.' },
    { status: 401, headers: { 'cache-control': 'no-store' } },
  );
  for (const cookie of source.cookies.getAll()) unauthorized.cookies.set(cookie);
  return unauthorized;
}

function redirectKeepingCookies(
  request: NextRequest,
  target: string,
  source: NextResponse,
): NextResponse {
  const redirect = NextResponse.redirect(new URL(target, request.url));
  for (const cookie of source.cookies.getAll()) redirect.cookies.set(cookie);
  for (const [key, value] of source.headers) {
    if (key === 'cache-control' || key === 'expires' || key === 'pragma')
      redirect.headers.set(key, value);
  }
  return redirect;
}
