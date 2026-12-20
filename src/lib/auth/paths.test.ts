import { describe, expect, it } from 'vitest';
import { buildLoginPath, isApiPath, isPublicPath, sanitizeNextPath } from './paths';

describe('sanitizeNextPath', () => {
  it.each([
    ['/portfolio', '/portfolio'],
    ['/stocks?tab=dcf', '/stocks?tab=dcf'],
    ['/', '/'],
  ])('saját relatív útvonalat elfogad: %s', (input, expected) => {
    expect(sanitizeNextPath(input)).toBe(expected);
  });

  it.each([
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    '\\\\evil.example',
    'javascript:alert(1)',
    'portfolio',
    '/portfolio\r\nSet-Cookie: x=1',
    '/login',
    '/login?next=/login',
    '/auth/callback',
    '',
    null,
    undefined,
    42,
    `/${'a'.repeat(3000)}`,
  ])('veszélyes vagy értelmetlen célt a dashboardra cserél: %j', (input) => {
    expect(sanitizeNextPath(input)).toBe('/');
  });
});

describe('isPublicPath', () => {
  it('a /login és az /auth/* nyilvános, minden más védett', () => {
    expect(isPublicPath('/login')).toBe(true);
    expect(isPublicPath('/auth/callback')).toBe(true);
    expect(isPublicPath('/')).toBe(false);
    expect(isPublicPath('/portfolio')).toBe(false);
    expect(isPublicPath('/loginx')).toBe(false);
    expect(isPublicPath('/authors')).toBe(false);
  });
});

describe('buildLoginPath', () => {
  it('az eredeti útvonalat kódolva a next paraméterbe teszi', () => {
    expect(buildLoginPath('/portfolio')).toBe('/login?next=%2Fportfolio');
    expect(buildLoginPath('/stocks', '?q=SAP')).toBe('/login?next=%2Fstocks%3Fq%3DSAP');
  });

  it('a dashboardnál nem tesz next paramétert', () => {
    expect(buildLoginPath('/')).toBe('/login');
  });
});

describe('isApiPath', () => {
  it.each([
    ['/api', true],
    ['/api/instruments/search', true],
    ['/apis', false],
    ['/stocks/api', false],
    ['/', false],
  ])('%s → %s', (pathname, expected) => {
    expect(isApiPath(pathname)).toBe(expected);
  });
});
