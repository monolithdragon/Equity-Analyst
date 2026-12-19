'use server';

import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/infrastructure/db/supabase/server-client';
import { LOGIN_PATH, sanitizeNextPath } from '@/lib/auth/paths';

const SignInSchema = z.object({
  email: z.email(),
  password: z.string().min(1).max(256),
  next: z.string().max(2048).optional(),
});

export type SignInState =
  | { status: 'idle' }
  | { status: 'error'; kind: 'invalid_credentials' | 'service_unavailable'; email: string };

const HTTP_SERVER_ERROR = 500;

/**
 * Bejelentkezés e-mail-címmel és jelszóval. Hibás adatnál általános hibát ad (nem árulja el, melyik mező volt rossz).
 * Siker esetén átirányít a `next` útvonalra (csak saját, relatív útvonal – nyílt átirányítás elleni védelem).
 */
export async function signIn(_previous: SignInState, formData: FormData): Promise<SignInState> {
  const parsed = SignInSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
    next: formData.get('next') ?? undefined,
  });
  const email = typeof formData.get('email') === 'string' ? String(formData.get('email')) : '';
  if (!parsed.success) {
    return { status: 'error', kind: 'invalid_credentials', email };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });
    if (error) {
      const unavailable =
        isAuthRetryableFetchError(error) ||
        (error.status !== undefined && error.status >= HTTP_SERVER_ERROR);
      return {
        status: 'error',
        kind: unavailable ? 'service_unavailable' : 'invalid_credentials',
        email,
      };
    }
  } catch {
    // Pl. hiányzó környezeti változó vagy elérhetetlen Supabase. Az e-mail-címet és a jelszót nem naplózzuk.
    return { status: 'error', kind: 'service_unavailable', email };
  }

  redirect(sanitizeNextPath(parsed.data.next));
}

/** Kijelentkezés: törli a munkamenetet (sütiket), majd a /login oldalra irányít. */
export async function signOut(): Promise<void> {
  try {
    const supabase = await createSupabaseServerClient();
    // 'local': csak ezt az eszközt jelentkezteti ki, a felhasználó többi munkamenetét nem.
    await supabase.auth.signOut({ scope: 'local' });
  } catch {
    // Ha a szolgáltatás nem érhető el, a helyi süti akkor is lejár; a /login oldalra így is továbblépünk.
  }
  redirect(LOGIN_PATH);
}
