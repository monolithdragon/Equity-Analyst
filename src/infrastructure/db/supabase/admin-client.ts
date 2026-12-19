import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { getServerEnv } from '@/infrastructure/config/env';
import type { Database } from '@/infrastructure/db/database.types';

/**
 * Supabase-kliens a secret kulccsal: MEGKERÜLI az RLS-t. Csak megosztott piaci/referenciaadat írására
 * és üzemeltetési feladatra használható (Phase 06-tól), felhasználói adatra soha.
 */
export function createSupabaseAdminClient() {
  const env = getServerEnv();
  return createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
