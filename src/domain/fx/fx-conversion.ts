import {
  currencyMismatchFailure,
  describeInputs,
  fail,
  missingInputFailure,
  ONE,
} from '@/domain/formulas/calc-helpers';
import { daysBetween } from '@/domain/formulas/general/cagr';
import { warning } from '@/domain/formulas/warnings';
import { type CalcResult, type CalcWarning, success } from '@/domain/shared/calc-result';
import { type CurrencyCode, currencyCode } from '@/domain/shared/currency';
import { D, type Dec } from '@/domain/shared/decimal';
import { type Money, money } from '@/domain/shared/money';
import type { IsoDate } from '@/domain/shared/period';
import { moneyUnit, UNIT_NUMBER } from '@/domain/shared/unit';

/** Egy árfolyam: 1 egység `from` = `rate` egység `to` a megadott napon. */
export interface FxRate {
  readonly from: CurrencyCode;
  readonly to: CurrencyCode;
  readonly date: IsoDate;
  readonly rate: Dec;
}

/** Piaci alegységek (a `currencies` tábla `parent_code` / `parent_factor` oszlopaival egyezik). */
export const CURRENCY_SUBUNITS: ReadonlyMap<
  CurrencyCode,
  { readonly parent: CurrencyCode; readonly factor: Dec }
> = new Map([[currencyCode('GBX'), { parent: currencyCode('GBP'), factor: new D('0.01') }]]);

/** Az árfolyam legfeljebb ennyi nappal lehet korábbi a kért napnál (P-14). */
export const MAX_FX_FALLBACK_DAYS = 5;

/** A fő pénznem és a szorzó (pl. GBX → GBP, 0.01); fő pénznemnél önmaga és 1. */
function mainUnit(currency: CurrencyCode): {
  readonly currency: CurrencyCode;
  readonly factor: Dec;
} {
  const subunit = CURRENCY_SUBUNITS.get(currency);
  return subunit ? { currency: subunit.parent, factor: subunit.factor } : { currency, factor: ONE };
}

/** Alegység → fő pénznem (pl. `1250 GBX` → `12.5 GBP`); fő pénznemnél változatlan. */
export function toMainUnit(value: Money): Money {
  const unit = mainUnit(value.currency);
  return money(value.amount.times(unit.factor), unit.currency);
}

/**
 * P-14 – Keresztárfolyam közös bázisból (ECB: EUR): `rate(A→B) = rate(bázis→B) / rate(bázis→A)`.
 * Példa: `USD→HUF = EURHUF / EURUSD`. A két árfolyam azonos bázisú és azonos napi kell legyen.
 */
export function crossRate(
  baseToTarget: FxRate | null,
  baseToSource: FxRate | null,
): CalcResult<FxRate> {
  const inputs = describeInputs({
    baseToTarget: baseToTarget?.rate,
    baseToSource: baseToSource?.rate,
  });
  if (baseToTarget === null || baseToSource === null) {
    return missingInputFailure('P-14', inputs, [
      ...(baseToTarget === null ? ['baseToTarget'] : []),
      ...(baseToSource === null ? ['baseToSource'] : []),
    ]);
  }
  if (baseToTarget.from !== baseToSource.from) {
    return currencyMismatchFailure('P-14', inputs, [baseToTarget.from, baseToSource.from]);
  }
  if (baseToTarget.date !== baseToSource.date) {
    return fail(
      'P-14',
      'PERIOD_MISMATCH',
      'A keresztárfolyam két árfolyama eltérő napra vonatkozik.',
      inputs,
    );
  }
  if (baseToTarget.rate.lte(0) || baseToSource.rate.lte(0)) {
    return fail('P-14', 'INVALID_INPUT', 'Az árfolyam pozitív kell legyen.', inputs);
  }
  const rate: FxRate = {
    from: baseToSource.to,
    to: baseToTarget.to,
    date: baseToTarget.date,
    rate: baseToTarget.rate.div(baseToSource.rate),
  };
  return success('P-14', rate, UNIT_NUMBER, inputs);
}

/**
 * P-14 – Árfolyam kiválasztása egy napra: a pontos nap, vagy legfeljebb 5 nappal korábbi (előző banki nap)
 * árfolyam `FX_RATE_FROM_PREVIOUS_DAY` figyelmeztetéssel. Régebbi → `MISSING_INPUT`.
 */
export function selectRate(
  rates: readonly FxRate[],
  from: CurrencyCode,
  to: CurrencyCode,
  date: IsoDate,
): CalcResult<FxRate> {
  const inputs = { from, to, date };
  const candidates = rates
    .filter((rate) => rate.from === from && rate.to === to && rate.date <= date)
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  const latest = candidates[0];
  if (latest === undefined || daysBetween(latest.date, date) > MAX_FX_FALLBACK_DAYS) {
    return missingInputFailure('P-14', inputs, [`rate(${from}→${to}, ${date})`]);
  }
  const warnings: CalcWarning[] = latest.date < date ? [warning('FX_RATE_FROM_PREVIOUS_DAY')] : [];
  return success('P-14', latest, UNIT_NUMBER, { ...inputs, rateDate: latest.date }, warnings);
}

/**
 * P-14 – Devizaátváltás: `value_base = value_local × rate(local→base)`. Az alegységeket (GBX) előbb
 * fő pénznemre váltja; azonos fő pénznem között nem kell árfolyam. Fordított irányú árfolyam (`to → from`)
 * is használható (`1 / rate`). Ha `asOf` későbbi az árfolyam napjánál, figyelmeztetést ad.
 */
export function convert(
  value: Money,
  target: CurrencyCode,
  rate: FxRate | null,
  asOf: IsoDate | null = null,
): CalcResult<Money> {
  const inputs = describeInputs({ value, rate: rate?.rate });
  const source = mainUnit(value.currency);
  const destination = mainUnit(target);
  const mainAmount = value.amount.times(source.factor);
  if (source.currency === destination.currency) {
    return success(
      'P-14',
      money(mainAmount.div(destination.factor), target),
      moneyUnit(target),
      inputs,
    );
  }
  if (rate === null)
    return missingInputFailure('P-14', inputs, [
      `rate(${source.currency}→${destination.currency})`,
    ]);
  const direct = rate.from === source.currency && rate.to === destination.currency;
  const inverse = rate.from === destination.currency && rate.to === source.currency;
  if (!direct && !inverse)
    return currencyMismatchFailure('P-14', inputs, [source.currency, rate.from]);
  if (rate.rate.lte(0))
    return fail('P-14', 'INVALID_INPUT', 'Az árfolyam pozitív kell legyen.', inputs);
  // Fordított iránynál közvetlen osztás (nem `1 / rate` szorzás), hogy ne legyen köztes kerekítés.
  const inTarget = direct ? mainAmount.times(rate.rate) : mainAmount.div(rate.rate);
  const converted = inTarget.div(destination.factor);
  const warnings = asOf !== null && rate.date < asOf ? [warning('FX_RATE_FROM_PREVIOUS_DAY')] : [];
  return success('P-14', money(converted, target), moneyUnit(target), inputs, warnings);
}
