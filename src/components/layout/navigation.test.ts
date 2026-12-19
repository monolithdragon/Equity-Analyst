import { describe, expect, it } from 'vitest';
import { isActivePath, MAIN_NAVIGATION } from './navigation';

describe('isActivePath', () => {
  it('a gyökér csak pontos egyezésre aktív', () => {
    expect(isActivePath('/', '/')).toBe(true);
    expect(isActivePath('/stocks', '/')).toBe(false);
  });
  it('aloldalon a szülő menüpont aktív', () => {
    expect(isActivePath('/stocks/123/dcf', '/stocks')).toBe(true);
  });
  it('hasonló előtag nem téveszt meg', () => {
    expect(isActivePath('/stocksX', '/stocks')).toBe(false);
  });
});

describe('MAIN_NAVIGATION', () => {
  it('7 menüpont, egyedi útvonalakkal', () => {
    expect(MAIN_NAVIGATION).toHaveLength(7);
    expect(new Set(MAIN_NAVIGATION.map((item) => item.href)).size).toBe(7);
  });
});
