/**
 * Az application réteg várt hibái. Mindegyik felhasználónak szóló magyar üzenetet visz (`userMessageHu`);
 * a technikai ok a `cause`-ban marad, és csak a szerveroldali naplóba kerülhet.
 */
export abstract class AppError extends Error {
  abstract readonly code: string;

  constructor(
    public readonly userMessageHu: string,
    options?: { cause?: unknown },
  ) {
    super(userMessageHu, options);
    this.name = new.target.name;
  }
}

export class ValidationError extends AppError {
  readonly code = 'VALIDATION_ERROR';
}

export class NotFoundError extends AppError {
  readonly code = 'NOT_FOUND';
}

export class AuthorizationError extends AppError {
  readonly code = 'UNAUTHORIZED';
}

export class QuotaExceededError extends AppError {
  readonly code = 'QUOTA_EXCEEDED';
}

export class ExternalServiceError extends AppError {
  readonly code = 'EXTERNAL_SERVICE_ERROR';
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
