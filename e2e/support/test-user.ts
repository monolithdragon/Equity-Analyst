import { createClient } from '@supabase/supabase-js';

/** Csak a HELYI Supabase-ben létező E2E-tesztfelhasználó. Nem valódi fiók; élesben nem létezik. */
export const E2E_USER = {
  email: 'e2e-user@example.com',
  password: 'e2e-helyi-jelszo-2026',
} as const;

export const AUTH_STATE_PATH = 'playwright/.auth/user.json';

const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost']);

/**
 * Létrehozza (vagy jelszóra visszaállítja) a tesztfelhasználót az admin API-val.
 * Biztonsági korlát: csak helyi Supabase-címre fut le.
 */
export async function ensureE2eUser(): Promise<void> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secretKey) {
    throw new Error(
      'Hiányzó NEXT_PUBLIC_SUPABASE_URL vagy SUPABASE_SECRET_KEY a .env.local fájlban.',
    );
  }
  if (!LOCAL_HOSTS.has(new URL(url).hostname)) {
    throw new Error('Az E2E-tesztek csak helyi Supabase-szel futhatnak (127.0.0.1 / localhost).');
  }

  const admin = createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const created = await admin.auth.admin.createUser({
    email: E2E_USER.email,
    password: E2E_USER.password,
    email_confirm: true,
  });
  if (!created.error) return;
  if (created.error.code !== 'email_exists') throw created.error;

  const { data, error } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;
  const existing = data.users.find((user) => user.email === E2E_USER.email);
  if (!existing) throw new Error('A tesztfelhasználó létezik, de nem található.');
  const updated = await admin.auth.admin.updateUserById(existing.id, {
    password: E2E_USER.password,
  });
  if (updated.error) throw updated.error;
}
