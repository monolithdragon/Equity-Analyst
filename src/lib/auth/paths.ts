/** A bejelentkezési oldal útvonala. */
export const LOGIN_PATH = '/login';
/** Bejelentkezés utáni alapértelmezett cél (dashboard). */
export const DEFAULT_AFTER_LOGIN_PATH = '/';

const MAX_NEXT_PATH_LENGTH = 2048;
// Vezérlőkarakterek (pl. sortörés) – fejléc-befecskendezés ellen.
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;
const SAFE_BASE = 'http://equity-analyst.invalid';

/** Bejelentkezés nélkül is elérhető útvonal-e (különben a Proxy a /login oldalra irányít). */
export function isPublicPath(pathname: string): boolean {
  return (
    pathname === LOGIN_PATH ||
    pathname.startsWith(`${LOGIN_PATH}/`) ||
    pathname === '/auth' ||
    pathname.startsWith('/auth/')
  );
}

/** API-útvonal-e (bejelentkezés nélkül JSON 401-et kap, nem átirányítást). */
export function isApiPath(pathname: string): boolean {
  return pathname === '/api' || pathname.startsWith('/api/');
}

/**
 * A `next` paraméter ellenőrzése (nyílt átirányítás elleni védelem): csak saját, relatív útvonal fogadható el.
 * Minden más esetben a dashboardra irányítunk.
 */
export function sanitizeNextPath(value: unknown): string {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_NEXT_PATH_LENGTH) {
    return DEFAULT_AFTER_LOGIN_PATH;
  }
  // `//host` és `/\host` a böngészőben másik webhelyre mutatna; a visszaper is gyanús.
  if (
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\') ||
    CONTROL_CHARACTERS.test(value)
  ) {
    return DEFAULT_AFTER_LOGIN_PATH;
  }
  const resolved = new URL(value, SAFE_BASE);
  if (resolved.origin !== SAFE_BASE || isPublicPath(resolved.pathname)) {
    return DEFAULT_AFTER_LOGIN_PATH;
  }
  return `${resolved.pathname}${resolved.search}${resolved.hash}`;
}

/** A bejelentkezési oldal címe, amely bejelentkezés után visszavisz az eredeti oldalra. */
export function buildLoginPath(pathname: string, search = ''): string {
  const next = sanitizeNextPath(`${pathname}${search}`);
  return next === DEFAULT_AFTER_LOGIN_PATH
    ? LOGIN_PATH
    : `${LOGIN_PATH}?next=${encodeURIComponent(next)}`;
}
