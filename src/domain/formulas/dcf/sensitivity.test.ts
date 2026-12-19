import { describe, expect, it } from 'vitest';
import type { Dec } from '@/domain/shared/decimal';
import { d, expectClose, expectFailure, okValue } from '../test-helpers';
import { buildSensitivityGrid, defaultSensitivityAxes } from './sensitivity';
import { fraction, VERIFIED_FCFF } from './test-fixtures';

describe('S-44 DCF Sensitivity', () => {
  it('alapértelmezett tengelyek: r ± 2 pont (1 pontos lépés), g ± 1 pont (0,5 pontos lépés)', () => {
    const axes = defaultSensitivityAxes(d('0.10'), d('0.03'));
    expect(axes.discountRates.map((value) => value.toFixed())).toEqual([
      '0.08',
      '0.09',
      '0.1',
      '0.11',
      '0.12',
    ]);
    expect(axes.terminalGrowths.map((value) => value.toFixed())).toEqual([
      '0.02',
      '0.025',
      '0.03',
      '0.035',
      '0.04',
    ]);
  });

  it('dokumentált: a (r = 0.10, g = 0.03) cella = 28.428571… (199/7)', () => {
    const grid = okValue(buildSensitivityGrid(VERIFIED_FCFF));
    expect(grid.cells).toHaveLength(5);
    expect(grid.cells[0]).toHaveLength(5);
    expectClose(okValue(grid.cells[2][2]), fraction('199', '7').toFixed());
    expect(grid.cells[2][2].formulaId).toBe('S-44');
  });

  it('dokumentált: a (r = 0.03, g = 0.03) cella érvénytelen', () => {
    const grid = okValue(
      buildSensitivityGrid(VERIFIED_FCFF, {
        discountRates: [d('0.03'), d('0.05')],
        terminalGrowths: [d('0.03')],
      }),
    );
    expectFailure(grid.cells[0][0], 'DISCOUNT_RATE_NOT_ABOVE_GROWTH');
    expect(grid.cells[0][1].ok).toBe(true);
  });

  it('tulajdonságteszt: soron belül r növelésével szigorúan csökken, oszlopon belül g növelésével szigorúan nő', () => {
    const rates = ['0.05', '0.06', '0.07', '0.08', '0.09', '0.10', '0.12', '0.15'].map(d);
    const growths = ['-0.01', '0', '0.01', '0.02', '0.03', '0.04'].map(d);
    const grid = okValue(
      buildSensitivityGrid(VERIFIED_FCFF, { discountRates: rates, terminalGrowths: growths }),
    );
    const valueAt = (row: number, column: number): Dec | null => {
      const cell = grid.cells[row][column];
      return cell.ok ? cell.value : null;
    };
    let comparisons = 0;
    for (let row = 0; row < growths.length; row += 1) {
      for (let column = 0; column < rates.length; column += 1) {
        const current = valueAt(row, column);
        const right = column + 1 < rates.length ? valueAt(row, column + 1) : null;
        const below = row + 1 < growths.length ? valueAt(row + 1, column) : null;
        if (current !== null && right !== null) {
          expect(right.lt(current)).toBe(true);
          comparisons += 1;
        }
        if (current !== null && below !== null) {
          expect(below.gt(current)).toBe(true);
          comparisons += 1;
        }
      }
    }
    expect(comparisons).toBeGreaterThan(60);
  });

  it('a tengelyeket növekvő sorrendbe rendezi', () => {
    const grid = okValue(
      buildSensitivityGrid(VERIFIED_FCFF, {
        discountRates: [d('0.12'), d('0.08')],
        terminalGrowths: [d('0.03'), d('0.02')],
      }),
    );
    expect(grid.discountRates.map((value) => value.toFixed())).toEqual(['0.08', '0.12']);
    expect(grid.terminalGrowths.map((value) => value.toFixed())).toEqual(['0.02', '0.03']);
  });

  it('hiányzó alap r / g alapértelmezett tengelyhez → MISSING_INPUT; üres tengely → INVALID_INPUT', () => {
    expectFailure(buildSensitivityGrid({ ...VERIFIED_FCFF, discountRate: null }), 'MISSING_INPUT');
    expectFailure(
      buildSensitivityGrid({ ...VERIFIED_FCFF, terminalGrowth: null }),
      'MISSING_INPUT',
    );
    expectFailure(
      buildSensitivityGrid(VERIFIED_FCFF, { discountRates: [], terminalGrowths: [d('0.03')] }),
      'INVALID_INPUT',
    );
    const explicit = buildSensitivityGrid(
      { ...VERIFIED_FCFF, discountRate: null },
      { discountRates: [d('0.1')], terminalGrowths: [d('0.03')] },
    );
    expectClose(okValue(okValue(explicit).cells[0][0]), fraction('199', '7').toFixed());
  });
});
