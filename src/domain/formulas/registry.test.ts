/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import { FORMULA_IDS, type FormulaId, isFormulaId } from './formula-id';
import { FORMULA_REGISTRY, getFormulaInfo } from './registry';
import { WARNING_MESSAGES_HU, warning } from './warnings';

/** A domain összes modulja a tesztfájlok nélkül (különben a tesztjeik itt is lefutnának). */
const MODULES = import.meta.glob<Record<string, unknown>>(
  ['/src/domain/**/*.ts', '!/src/domain/**/*.test.ts'],
  { eager: true },
);

describe('képletregiszter', () => {
  it('106 bejegyzés: S 50, E 27, P 14, X 15', () => {
    expect(FORMULA_REGISTRY).toHaveLength(106);
    const counts = FORMULA_REGISTRY.reduce<Record<string, number>>((acc, info) => {
      acc[info.group] = (acc[info.group] ?? 0) + 1;
      return acc;
    }, {});
    expect(counts).toEqual({ S: 50, E: 27, P: 14, X: 15 });
  });

  it('az azonosítók egyeznek a FORMULA_IDS listával, sorrendben és ismétlés nélkül', () => {
    expect(FORMULA_REGISTRY.map((info) => info.id)).toEqual([...FORMULA_IDS]);
    expect(new Set(FORMULA_IDS).size).toBe(106);
  });

  it('a csoport az azonosító előtagja; minden szöveges mező ki van töltve', () => {
    for (const info of FORMULA_REGISTRY) {
      expect(info.id.startsWith(info.group)).toBe(true);
      expect(info.nameHu.trim(), info.id).not.toBe('');
      expect(info.descriptionHu.trim(), info.id).not.toBe('');
      expect(info.formulaText.trim(), info.id).not.toBe('');
    }
  });

  it('minden kódhely létező modulra és exportált függvényre mutat', () => {
    for (const info of FORMULA_REGISTRY) {
      const [file, exportName] = info.module.split('#');
      const loaded = MODULES[`/src/domain/${file}`];
      expect(loaded, `${info.id}: ${file}`).toBeDefined();
      expect(typeof loaded?.[exportName], `${info.id}: ${info.module}`).toBe('function');
    }
  });

  it('a dokumentum mintabejegyzése (S-12)', () => {
    expect(getFormulaInfo('S-12')).toMatchObject({
      nameHu: 'Árfolyam/nyereség',
      abbreviation: 'P/E',
      formulaText: 'P/E = Ár / EPS (TTM, hígított)',
      unit: 'multiple',
      module: 'formulas/stock/valuation.ts#priceToEarnings',
    });
  });

  it('azonosító-ellenőrzés és ismeretlen azonosító', () => {
    expect(isFormulaId('X-15')).toBe(true);
    expect(isFormulaId('S-51')).toBe(false);
    expect(() => getFormulaInfo('S-99' as string as FormulaId)).toThrow(RangeError);
  });
});

describe('figyelmeztetések listája', () => {
  it('minden kódhoz van magyar szöveg, és a warning() ezt adja vissza', () => {
    for (const [code, message] of Object.entries(WARNING_MESSAGES_HU)) {
      expect(message.trim()).not.toBe('');
      expect(warning(code as keyof typeof WARNING_MESSAGES_HU)).toEqual({
        code,
        messageHu: message,
      });
    }
  });
});
