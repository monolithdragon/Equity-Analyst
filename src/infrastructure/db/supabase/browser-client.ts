import { createBrowserClient } from '@supabase/ssr';
import type { Database } from '@/infrastructure/db/database.types';

/**
 * Supabase-kliens a böngészőben (csak publishable kulcs; minden adatot az RLS véd).
 * A `process.env.NEXT_PUBLIC_*` hivatkozást a Next.js fordításkor behelyettesíti, ezért pontosan így kell írni.
 * Phase 04-ben még nincs használatban: a bejelentkezés Server Actionnel történik.
 */
export function createSupabaseBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) {
    throw new Error(
      'Hiányzó környezeti változó(k): NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Lásd: .env.example',
    );
  }
  return createBrowserClient<Database>(url, publishableKey);
}
