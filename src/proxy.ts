import type { NextRequest } from 'next/server';
import { updateSession } from '@/infrastructure/db/supabase/update-session';

/** Minden kérés előtt fut: frissíti a Supabase-munkamenetet, és a nem bejelentkezett kérést a /login oldalra irányítja. */
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Statikus fájlok és képek kimaradnak (különben a CSS/JS betöltését is átirányítanánk).
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
