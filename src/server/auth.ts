import 'server-only';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { createSupabaseServerClient } from '@/infrastructure/db/supabase/server-client';
import { LOGIN_PATH } from '@/lib/auth/paths';

export interface CurrentUser {
  readonly id: string;
  readonly email: string | null;
}

/**
 * A bejelentkezett felhasználó, a token aláírásának ellenőrzésével (`getClaims()`), vagy `null`.
 * A `cache` miatt egy kérésen belül csak egyszer fut le, akárhány komponens hívja.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.getClaims();
    const claims = data?.claims;
    if (error || typeof claims?.sub !== 'string') return null;
    return { id: claims.sub, email: typeof claims.email === 'string' ? claims.email : null };
  } catch {
    return null;
  }
});

/** Védett szerverkódhoz: bejelentkezés nélkül a /login oldalra irányít. A Proxy mellett második védelmi vonal. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(LOGIN_PATH);
  return user;
}
