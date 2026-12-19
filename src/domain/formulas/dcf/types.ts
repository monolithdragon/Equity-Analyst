import type { CurrencyCode } from '@/domain/shared/currency';
import type { Dec } from '@/domain/shared/decimal';

/**
 * DCF-módszerek (docs/06_FINANCIAL_FORMULAS.md 5.1) – nem keverhetők:
 * - `fcff`: FCFF (X-07) + WACC → vállalatérték, ebből a saját tőke a nettó adósság levonásával;
 * - `fcfe`: FCFE (X-08) + saját tőke költsége → közvetlenül a saját tőke értéke (nincs nettóadósság-levonás);
 * - `simplified_fcf`: OCF − CapEx (S-24), a felhasználó választja, FCFF- vagy FCFE-közelítésként kezeljük.
 */
export type DcfMethod = 'fcff' | 'fcfe' | 'simplified_fcf';
export type SimplifiedTreatment = 'as_fcff' | 'as_fcfe';

/** Minden módszer közös feltételezései. Minden összeg a `currency` pénznemben, decimális számként. */
interface DcfCommonAssumptions {
  readonly currency: CurrencyCode;
  /** `CF_0`: a kiinduló (utolsó évi vagy TTM) cash flow a választott módszer szerint. */
  readonly baseCashFlow: Dec | null;
  /** Az explicit előrejelzés éves növekedési rátái `g_1 … g_N` (alapértelmezés: N = 3, legfeljebb 10). */
  readonly growthRates: readonly (Dec | null)[];
  /** `r`: WACC (vállalati módszernél) vagy a saját tőke költsége (FCFE-nél); 0 < r ≤ 0.5. */
  readonly discountRate: Dec | null;
  /** `g`: terminális (örökös) növekedés; `r > g` kötelező. */
  readonly terminalGrowth: Dec | null;
  readonly dilutedShares: Dec | null;
  /** Aktuális ár ugyanabban a pénznemben; `null` → nincs biztonsági sáv. */
  readonly currentPrice: Dec | null;
}

/** A vállalatértéktől a saját tőkéig vezető híd (csak vállalati módszernél). */
interface EnterpriseBridge {
  /** Kötelező (S-41). */
  readonly netDebt: Dec | null;
  /** `null`: nem közölt → 0 + `ASSUMED_ZERO` figyelmeztetés. */
  readonly minorityInterest: Dec | null;
  readonly preferredEquity: Dec | null;
  /** Opcionális, hozzáadandó nem működési eszközök. */
  readonly nonOperatingAssets?: Dec | null;
}

export interface FcffDcfAssumptions extends DcfCommonAssumptions, EnterpriseBridge {
  readonly method: 'fcff';
}

export interface FcfeDcfAssumptions extends DcfCommonAssumptions {
  readonly method: 'fcfe';
}

export interface SimplifiedAsFcffAssumptions extends DcfCommonAssumptions, EnterpriseBridge {
  readonly method: 'simplified_fcf';
  readonly simplifiedTreatment: 'as_fcff';
}

export interface SimplifiedAsFcfeAssumptions extends DcfCommonAssumptions {
  readonly method: 'simplified_fcf';
  readonly simplifiedTreatment: 'as_fcfe';
}

export type DcfAssumptions =
  | FcffDcfAssumptions
  | FcfeDcfAssumptions
  | SimplifiedAsFcffAssumptions
  | SimplifiedAsFcfeAssumptions;

/** Vállalatérték-alapú-e a módszer (ekkor kell a nettóadósság-híd). */
export function usesEnterpriseBridge(
  assumptions: DcfAssumptions,
): assumptions is FcffDcfAssumptions | SimplifiedAsFcffAssumptions {
  return (
    assumptions.method === 'fcff' ||
    (assumptions.method === 'simplified_fcf' && assumptions.simplifiedTreatment === 'as_fcff')
  );
}

export interface DcfResult {
  readonly projectedCashFlows: readonly Dec[];
  readonly presentValues: readonly Dec[];
  /** S-37 */
  readonly pvExplicit: Dec;
  /** S-38 */
  readonly terminalValue: Dec;
  /** S-39 */
  readonly pvTerminalValue: Dec;
  /** S-40 – csak vállalati módszernél; FCFE-nél `null`. */
  readonly enterpriseValue: Dec | null;
  /** S-41 */
  readonly equityValue: Dec;
  /** S-42 */
  readonly intrinsicPerShare: Dec;
  /** S-43 – ár nélkül vagy nem pozitív belső értéknél `null`. */
  readonly marginOfSafety: Dec | null;
  /** A terminális érték jelenértékének aránya a teljes jelenértékben; > 0.75 → figyelmeztetés. */
  readonly terminalValueShare: Dec;
}
