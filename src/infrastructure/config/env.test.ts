import { describe, expect, it } from 'vitest';
import { EnvValidationError, parseServerEnv } from './env';

const SECRET = 'sb_secret_TITKOS_ERTEK_0123456789';
const VALID = {
  NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_0123456789abcdef',
  SUPABASE_SECRET_KEY: SECRET,
};

function captureError(source: Record<string, string | undefined>): EnvValidationError {
  try {
    parseServerEnv(source);
  } catch (error) {
    if (error instanceof EnvValidationError) return error;
    throw error;
  }
  throw new Error('A validálásnak hibát kellett volna adnia');
}

describe('parseServerEnv', () => {
  it('érvényes beállításnál alapértelmezett értékeket ad', () => {
    const env = parseServerEnv(VALID);
    expect(env.DATA_PROVIDER_MODE).toBe('live');
    expect(env.SEC_USER_AGENT).toBeUndefined();
  });

  it('az üres szöveget „nincs megadva”-ként kezeli', () => {
    const env = parseServerEnv({ ...VALID, DATA_PROVIDER_MODE: '', SEC_USER_AGENT: '' });
    expect(env.DATA_PROVIDER_MODE).toBe('live');
    expect(env.SEC_USER_AGENT).toBeUndefined();
  });

  it('hiányzó változónál a NEVÉT írja ki', () => {
    const error = captureError({ ...VALID, SUPABASE_SECRET_KEY: undefined });
    expect(error.variableNames).toEqual(['SUPABASE_SECRET_KEY']);
    expect(error.message).toContain('SUPABASE_SECRET_KEY');
  });

  it('érvénytelen értéknél sem írja ki az értéket', () => {
    const error = captureError({
      ...VALID,
      NEXT_PUBLIC_SUPABASE_URL: 'ftp://titkos-host',
      SUPABASE_SECRET_KEY: 'rovid',
    });
    expect(error.variableNames).toEqual(['NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SECRET_KEY']);
    expect(error.message).not.toContain('titkos-host');
    expect(error.message).not.toContain('rovid');
  });

  it('ismeretlen módot elutasít', () => {
    expect(captureError({ ...VALID, DATA_PROVIDER_MODE: 'mock' }).variableNames).toEqual([
      'DATA_PROVIDER_MODE',
    ]);
  });
});
