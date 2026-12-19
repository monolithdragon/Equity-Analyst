import { describe, expect, it } from 'vitest';
import { AuthorizationError, ExternalServiceError, isAppError, NotFoundError } from './errors';

describe('AppError', () => {
  it('magyar üzenetet, kódot és nevet ad; a technikai ok a cause-ban marad', () => {
    const cause = new Error('ECONNREFUSED 127.0.0.1:54321');
    const error = new ExternalServiceError('Az adatszolgáltató nem érhető el.', { cause });
    expect(error.userMessageHu).toBe('Az adatszolgáltató nem érhető el.');
    expect(error.message).toBe('Az adatszolgáltató nem érhető el.');
    expect(error.code).toBe('EXTERNAL_SERVICE_ERROR');
    expect(error.name).toBe('ExternalServiceError');
    expect(error.cause).toBe(cause);
  });

  it('isAppError megkülönbözteti a várt és a váratlan hibát', () => {
    expect(isAppError(new NotFoundError('Nincs ilyen instrumentum.'))).toBe(true);
    expect(isAppError(new AuthorizationError('Jelentkezz be.'))).toBe(true);
    expect(isAppError(new Error('váratlan'))).toBe(false);
  });
});
