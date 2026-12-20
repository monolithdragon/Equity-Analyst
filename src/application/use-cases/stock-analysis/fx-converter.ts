import type { FxNoteView } from '@/application/dto/stock-analysis-view-model';
import type { GetFxRate } from '@/application/use-cases/get-fx-rate';
import { convert, type FxRate, toMainUnit } from '@/domain/fx/fx-conversion';
import type { CurrencyCode } from '@/domain/shared/currency';
import { toDecimalString } from '@/domain/shared/decimal';
import type { Money } from '@/domain/shared/money';
import type { IsoDate } from '@/domain/shared/period';

export interface ConvertedMoney {
  /** Átváltott érték; ha nincs árfolyam, az eredeti (így a képlet `CURRENCY_MISMATCH`-et ad – soha nem csendes keverés). */
  readonly value: Money | null;
  readonly note: FxNoteView | null;
}

/** Az árfolyamforrás felirata a jelöléshez (a `GetFxRate` az ECB-referenciaárfolyamokat használja). */
const FX_SOURCE_HU = 'ECB (Frankfurter)';

/**
 * Kimutatásértékek átváltása a kereskedési pénznemre (P-14, FR-STK-11). Az árfolyam a kimutatás időszakának
 * végnapjára vonatkozik (mérlegtételnél fordulónapi; forgalmi tételnél egyszerűsítésként szintén ez – lásd a
 * Phase 07 dokumentum 18. fejezetét). Naponként egyszer kéri le az árfolyamot.
 */
export function createFxConverter(getFxRate: GetFxRate, target: CurrencyCode) {
  const rates = new Map<string, Promise<FxRate | null>>();

  function rateFor(from: CurrencyCode, date: IsoDate): Promise<FxRate | null> {
    const key = `${from}|${date}`;
    let pending = rates.get(key);
    if (!pending) {
      pending = getFxRate
        .execute(from, target, date)
        .then((result) => (result.ok ? result.rate : null))
        .catch(() => null);
      rates.set(key, pending);
    }
    return pending;
  }

  return {
    target,
    async convert(value: Money | null, date: IsoDate, inputName: string): Promise<ConvertedMoney> {
      if (value === null) return { value: null, note: null };
      const source = toMainUnit(value);
      if (source.currency === target) return { value: source, note: null };
      const rate = await rateFor(source.currency, date);
      const converted = convert(source, target, rate, date);
      if (!converted.ok || rate === null) return { value, note: null };
      return {
        value: converted.value,
        note: {
          inputName,
          originalValue: toDecimalString(source.amount),
          originalCurrency: source.currency,
          convertedCurrency: target,
          rate: toDecimalString(rate.rate),
          rateDate: rate.date,
          source: FX_SOURCE_HU,
        },
      };
    },
  };
}

export type FxConverter = ReturnType<typeof createFxConverter>;
