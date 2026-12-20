import { createClient } from '@supabase/supabase-js';

const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost']);

/**
 * Egy jegyzés (és instrumentuma) törlése a HELYI adatbázisból – az E2E-tesztek saját tesztadatának takarítása.
 * Az instrumentum törlése kaszkádol (jegyzések, árak, kimutatások). Csak helyi Supabase-címre fut le.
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
