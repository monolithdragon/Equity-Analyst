import { createClient } from '@supabase/supabase-js';

const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost']);

/**
 * Igaz, ha az E2E a külön teszt-adatbázison fut (T-06-19): a `playwright.config.ts` a saját dev szerveres
 * futásnál állítja be. Külső szervernél (E2E_BASE_URL) hamis – ott a fejlesztői adatbázis élő adata van.
 */
export function isIsolatedE2eDatabase(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return Boolean(url) && url === process.env.E2E_ISOLATED_SUPABASE_URL;
}

/**
 * Egy jegyzés (és instrumentuma) törlése – az E2E-tesztek saját tesztadatának takarítása. Az instrumentum törlése
 * kaszkádol (jegyzések, árak, kimutatások). Biztonsági korlát: CSAK a külön, helyi E2E teszt-adatbázisban fut.
 */
export async function deleteInstrumentByListing(
  exchangeMic: string,
  symbol: string,
): Promise<void> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secretKey)
    throw new Error('Hiányzó NEXT_PUBLIC_SUPABASE_URL vagy SUPABASE_SECRET_KEY.');
  if (!LOCAL_HOSTS.has(new URL(url).hostname))
    throw new Error('Csak helyi Supabase-ben takarítunk.');
  if (!isIsolatedE2eDatabase())
    throw new Error('Csak a külön E2E teszt-adatbázisban takarítunk (npm run test:e2e).');
  const admin = createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await admin
    .from('listings')
    .select('instrument_id')
    .eq('exchange_mic', exchangeMic)
    .eq('symbol', symbol);
  if (error) throw error;
  for (const row of data ?? []) {
    const { error: deleteError } = await admin
      .from('instruments')
      .delete()
      .eq('id', row.instrument_id);
    if (deleteError) throw deleteError;
  }
}
