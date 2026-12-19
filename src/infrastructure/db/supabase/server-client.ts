import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { getServerEnv } from '@/infrastructure/config/env';
import type { Database } from '@/infrastructure/db/database.types';

/**
 * Supabase-kliens a bejelentkezett felhasználó nevében (publishable kulcs + munkamenet-süti → RLS érvényes).
 * Minden kérésben újra kell létrehozni – soha ne tárold globális változóban.
 */
export async function createSupabaseServerClient() {
  const env = getServerEnv();
  const cookieStore = await cookies();

  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Server Componentből a süti nem írható. Ez rendben van: a munkamenetet a Proxy (src/proxy.ts) frissíti.
          }
        },
      },
    },
  );
}
