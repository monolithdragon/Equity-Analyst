import { type CalcResult, type CalcWarning, success } from '@/domain/shared/calc-result';
import { D, type Dec } from '@/domain/shared/decimal';
import { moneyPerShareUnit, UNIT_NUMBER, UNIT_RATIO } from '@/domain/shared/unit';
import {
  checkDenominator,
  DENOMINATOR,
  describeInputs,
  describeList,
  fail,
  missingInputFailure,
  ONE,
  prepare,
  ZERO,
} from '../calc-helpers';
import { warning } from '../warnings';
import { type DcfAssumptions, type DcfResult, usesEnterpriseBridge } from './types';

/** Terminális növekedés fölötti figyelmeztetési küszöb (hosszú távú nominális GDP-növekedés). */
export const TERMINAL_GROWTH_WARNING_THRESHOLD = new D('0.04');
/** A terminális érték „dominanciájának” küszöbe (S-40). */
export const TERMINAL_VALUE_DOMINANCE_THRESHOLD = new D('0.75');
/** A diszkontráta megengedett felső határa (5.4). */
export const MAX_DISCOUNT_RATE = new D('0.5');
/** Az explicit előrejelzés megengedett hossza. */
export const MAX_FORECAST_YEARS = 10;
/** A történeti növekedés alapértelmezett tartománya a DCF-hez (5.2). */
export const FORECAST_GROWTH_FLOOR = new D('-0.10');
export const FORECAST_GROWTH_CAP = new D('0.25');

export interface ExplicitPresentValues {
  readonly presentValues: readonly Dec[];
  readonly total: Dec;
}

/**
 * S-37 – Az explicit cash flow-k jelenértéke (az S-37…S-39 önálló függvényei pénznem nélküli számmal dolgoznak,
 * az összeg a hívó pénznemében értendő): `Σ_{t=1..N} CF_t / (1 + r)^t`, `r > 0`. */
export function pvOfExplicitCashFlows(
  cashFlows: readonly (Dec | null)[],
  discountRate: Dec | null,
): CalcResult<ExplicitPresentValues> {
  const inputs = describeInputs({ ...describeList('cashFlow', cashFlows), discountRate });
  const missing = Object.entries(inputs)
    .filter(([, value]) => value === null)
    .map(([key]) => key);
  if (cashFlows.length === 0) return missingInputFailure('S-37', inputs, ['cashFlows']);
  if (missing.length > 0) return missingInputFailure('S-37', inputs, missing);
  const r = discountRate as Dec;
  if (r.lte(0)) return fail('S-37', 'INVALID_INPUT', 'A diszkontráta pozitív kell legyen.', inputs);
  const factor = ONE.plus(r);
  const presentValues = (cashFlows as readonly Dec[]).map((cashFlow, index) =>
    cashFlow.div(factor.pow(index + 1)),
  );
  const total = presentValues.reduce((sum, value) => sum.plus(value), ZERO);
  return success('S-37', { presentValues, total }, UNIT_NUMBER, inputs);
}

function terminalGrowthWarnings(terminalGrowth: Dec): CalcWarning[] {
  return terminalGrowth.gt(TERMINAL_GROWTH_WARNING_THRESHOLD)
    ? [warning('TERMINAL_GROWTH_ABOVE_GDP')]
    : [];
}

/**
 * S-38 – Terminális érték (Gordon-modell): `CF_N × (1 + g) / (r − g)`.
 * `r ≤ g` → `DISCOUNT_RATE_NOT_ABOVE_GROWTH`; `CF_N ≤ 0` → `NOT_MEANINGFUL`; `g > 0.04` → figyelmeztetés.
 */
export function terminalValueGordon(
  finalCashFlow: Dec | null,
  discountRate: Dec | null,
  terminalGrowth: Dec | null,
): CalcResult<Dec> {
  const prepared = prepare('S-38', { finalCashFlow, discountRate, terminalGrowth });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  if (values.discountRate.lte(values.terminalGrowth)) {
    return fail(
      'S-38',
      'DISCOUNT_RATE_NOT_ABOVE_GROWTH',
      'A diszkontráta nem nagyobb a terminális növekedésnél, ezért nincs érvényes terminális érték.',
      inputs,
    );
  }
  if (values.finalCashFlow.lte(0)) {
    return fail(
      'S-38',
      'NOT_MEANINGFUL',
      'Nem pozitív cash flow-ra a Gordon-féle terminális érték értelmetlen.',
      inputs,
    );
  }
  const value = values.finalCashFlow
    .times(ONE.plus(values.terminalGrowth))
    .div(values.discountRate.minus(values.terminalGrowth));
  return success('S-38', value, UNIT_NUMBER, inputs, terminalGrowthWarnings(values.terminalGrowth));
}

/** S-39 – A terminális érték jelenértéke: `tv / (1 + r)^N`, `r > 0`, `N ≥ 1` egész. */
export function pvOfTerminalValue(
  terminalValue: Dec | null,
  discountRate: Dec | null,
  forecastYears: Dec | null,
): CalcResult<Dec> {
  const prepared = prepare('S-39', { terminalValue, discountRate, forecastYears });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  if (values.discountRate.lte(0))
    return fail('S-39', 'INVALID_INPUT', 'A diszkontráta pozitív kell legyen.', inputs);
  if (!values.forecastYears.isInteger() || values.forecastYears.lt(1)) {
    return fail(
      'S-39',
      'INVALID_INPUT',
      'Az előrejelzési évek száma legalább 1 egész szám.',
      inputs,
    );
  }
  return success(
    'S-39',
    values.terminalValue.div(ONE.plus(values.discountRate).pow(values.forecastYears)),
    UNIT_NUMBER,
    inputs,
  );
}

/**
 * S-43 – Biztonsági sáv: `(intrinsic − price) / intrinsic`. Negatív eredmény: az ár a belső érték fölött van.
 * Nem pozitív belső érték → `NOT_MEANINGFUL`.
 */
export function marginOfSafety(intrinsicPerShare: Dec | null, price: Dec | null): CalcResult<Dec> {
  const prepared = prepare('S-43', { intrinsicPerShare, price });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  const invalid = checkDenominator(
    'S-43',
    inputs,
    values.intrinsicPerShare,
    'intrinsicPerShare',
    DENOMINATOR.positiveMeaningful,
  );
  if (invalid) return invalid;
  if (values.price.lt(0)) return fail('S-43', 'INVALID_INPUT', 'Az ár nem lehet negatív.', inputs);
  return success(
    'S-43',
    values.intrinsicPerShare.minus(values.price).div(values.intrinsicPerShare),
    UNIT_RATIO,
    inputs,
  );
}

/** A DCF bemeneteinek leírása (a növekedési ráták `growthRate_0 …` kulcsokkal). */
function describeAssumptions(assumptions: DcfAssumptions) {
  const bridge = usesEnterpriseBridge(assumptions)
    ? {
        netDebt: assumptions.netDebt,
        minorityInterest: assumptions.minorityInterest,
        preferredEquity: assumptions.preferredEquity,
        nonOperatingAssets: assumptions.nonOperatingAssets ?? null,
      }
    : {};
  return {
    baseCashFlow: assumptions.baseCashFlow,
    ...describeList('growthRate', assumptions.growthRates),
    discountRate: assumptions.discountRate,
    terminalGrowth: assumptions.terminalGrowth,
    dilutedShares: assumptions.dilutedShares,
    currentPrice: assumptions.currentPrice,
    ...bridge,
  };
}

/**
 * S-40…S-43 – A teljes DCF-lánc (docs/06 5.3): előrejelzés → explicit jelenérték → terminális érték →
 * vállalatérték (vállalati módszernél) → saját tőke → egy részvényre jutó belső érték → biztonsági sáv.
 * A validálás a 5.4 táblázat szerint történik; köztes kerekítés nincs.
 */
export function runDcf(assumptions: DcfAssumptions): CalcResult<DcfResult> {
  const raw = describeAssumptions(assumptions);
  const inputs = describeInputs(raw);
  const optionalKeys = new Set([
    'currentPrice',
    'minorityInterest',
    'preferredEquity',
    'nonOperatingAssets',
  ]);
  const missing = Object.entries(inputs)
    .filter(([key, value]) => value === null && !optionalKeys.has(key))
    .map(([key]) => key);
  if (missing.length > 0) return missingInputFailure('S-42', inputs, missing);
  const forecastYears = assumptions.growthRates.length;
  if (forecastYears < 1 || forecastYears > MAX_FORECAST_YEARS) {
    return fail(
      'S-42',
      'INVALID_INPUT',
      `Az explicit előrejelzés 1–${MAX_FORECAST_YEARS} év lehet.`,
      inputs,
    );
  }
  const r = assumptions.discountRate as Dec;
  const g = assumptions.terminalGrowth as Dec;
  const shares = assumptions.dilutedShares as Dec;
  const growthRates = assumptions.growthRates as readonly Dec[];
  if (r.lte(0) || r.gt(MAX_DISCOUNT_RATE)) {
    return fail('S-42', 'INVALID_INPUT', 'A diszkontráta 0 és 50% közé kell essen.', inputs);
  }
  if (shares.lte(0))
    return fail('S-42', 'INVALID_INPUT', 'A hígított részvényszám pozitív kell legyen.', inputs);
  if (growthRates.some((rate) => rate.lte(-1))) {
    return fail('S-42', 'INVALID_INPUT', 'A növekedési ráta nem lehet −100% vagy kisebb.', inputs);
  }
  if (assumptions.currentPrice !== null && assumptions.currentPrice.lt(0)) {
    return fail('S-42', 'INVALID_INPUT', 'Az ár nem lehet negatív.', inputs);
  }

  const projected: Dec[] = [];
  growthRates.reduce((previous, rate) => {
    const next = previous.times(ONE.plus(rate));
    projected.push(next);
    return next;
  }, assumptions.baseCashFlow as Dec);

  const terminal = terminalValueGordon(projected[projected.length - 1], r, g);
  if (!terminal.ok) return fail('S-42', terminal.reason, terminal.messageHu, inputs);
  // S-37 és S-39 ugyanazzal a képlettel, mint az önálló függvények (r > 0 és N ≥ 1 már ellenőrizve).
  const factor = ONE.plus(r);
  const presentValues = projected.map((cashFlow, index) => cashFlow.div(factor.pow(index + 1)));
  const pvExplicit = presentValues.reduce((sum, value) => sum.plus(value), ZERO);
  const pvTerminalValue = terminal.value.div(factor.pow(forecastYears));

  const warnings: CalcWarning[] = [...terminal.warnings];
  if (assumptions.method === 'simplified_fcf')
    warnings.unshift(warning('SIMPLIFIED_FCF_APPROXIMATION'));
  const presentTotal = pvExplicit.plus(pvTerminalValue);
  let enterpriseValue: Dec | null = null;
  let equityValue = presentTotal;
  if (usesEnterpriseBridge(assumptions)) {
    enterpriseValue = presentTotal;
    if (assumptions.minorityInterest === null || assumptions.preferredEquity === null)
      warnings.push(warning('ASSUMED_ZERO'));
    equityValue = presentTotal
      .minus(assumptions.netDebt as Dec)
      .minus(assumptions.minorityInterest ?? ZERO)
      .minus(assumptions.preferredEquity ?? ZERO)
      .plus(assumptions.nonOperatingAssets ?? ZERO);
  }
  // CF_N > 0 és g_t > −1 miatt minden előrejelzett cash flow pozitív, így a teljes jelenérték is pozitív.
  const terminalValueShare = pvTerminalValue.div(presentTotal);
  if (terminalValueShare.gt(TERMINAL_VALUE_DOMINANCE_THRESHOLD)) {
    warnings.push(warning('TERMINAL_VALUE_DOMINATES'));
  }
  if (equityValue.lte(0)) warnings.push(warning('NON_POSITIVE_EQUITY_VALUE'));
  const intrinsicPerShare = equityValue.div(shares);
  const price = assumptions.currentPrice;
  const safety =
    price === null || intrinsicPerShare.lte(0) ? null : marginOfSafety(intrinsicPerShare, price);

  const result: DcfResult = {
    projectedCashFlows: projected,
    presentValues,
    pvExplicit,
    terminalValue: terminal.value,
    pvTerminalValue,
    enterpriseValue,
    equityValue,
    intrinsicPerShare,
    marginOfSafety: safety !== null && safety.ok ? safety.value : null,
    terminalValueShare,
  };
  return success('S-42', result, moneyPerShareUnit(assumptions.currency), inputs, warnings);
}

/** Kényelmi segéd: a DCF eredményéből csak az egy részvényre jutó belső érték (S-42), a hibát továbbadva. */
export function intrinsicValuePerShare(assumptions: DcfAssumptions): CalcResult<Dec> {
  const result = runDcf(assumptions);
  if (!result.ok) return result;
  return success(
    'S-42',
    result.value.intrinsicPerShare,
    result.unit,
    result.inputs,
    result.warnings,
  );
}

export interface ClampedGrowth {
  readonly growthRate: Dec;
  readonly clamped: boolean;
  readonly warnings: readonly CalcWarning[];
}

/**
 * 5.2 – Alapértelmezett előrejelzési növekedés a történeti FCF-CAGR-ból: a [−0.10, 0.25] tartományba szorítva,
 * szorítás esetén `GROWTH_RATE_CLAMPED` figyelmeztetéssel. (Felhasználói módosítás előtti alapérték.)
 */
export function clampForecastGrowth(historicalCagr: Dec): ClampedGrowth {
  const growthRate = D.min(D.max(historicalCagr, FORECAST_GROWTH_FLOOR), FORECAST_GROWTH_CAP);
  const clamped = !growthRate.eq(historicalCagr);
  return { growthRate, clamped, warnings: clamped ? [warning('GROWTH_RATE_CLAMPED')] : [] };
}
