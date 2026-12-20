import type { CalcFailureReason, FormulaId } from '@/domain/shared/calc-result';
import type { DataDelay, DataQuality } from '@/domain/shared/data-point';
import type { FiscalPeriod, PeriodType } from '@/domain/shared/period';

/**
 * A részvényelemző oldal megjelenítésre kész adatai (Phase 07, T-07-01). „Buta” adatcsomag: minden érték
 * formázatlan decimális szöveg (a formázás a `lib/format` dolga), és minden szám visszakövethető
 * (képlet, bemenetek, forrás, dátum). A komponens ebből csak kirajzol, nem számol.
 */

/** actual: a forrás közölte · derived: a domain számolta · estimate: becslés · missing: nincs adat · not_meaningful: N/É */
export type MetricStatus = 'actual' | 'derived' | 'estimate' | 'missing' | 'not_meaningful';

export type MetricUnit =
  'money' | 'money_per_share' | 'ratio' | 'multiple' | 'shares' | 'percentage_points' | 'number';

export interface ProvenanceView {
  readonly providerId: string;
  /** Pl. SEC accession number, ESEF-fájl. */
  readonly sourceRef: string | null;
  /** ISO 8601 időbélyeg (UTC). */
  readonly fetchedAt: string;
  /** Az adat érvényességi napja (időszak vége, árfolyam napja). */
  readonly asOf: string | null;
  readonly quality: DataQuality;
  readonly delay: DataDelay | null;
  /** A kimutatássor forráscímkéje (pl. `us-gaap:Revenues`), ha egy sorhoz tartozik. */
  readonly lineSource: string | null;
}

/** Devizaátváltás jelölése (FR-STK-11): az eredeti érték és a felhasznált árfolyam. */
export interface FxNoteView {
  readonly inputName: string;
  readonly originalValue: string;
  readonly originalCurrency: string;
  readonly convertedCurrency: string;
  /** 1 egység eredeti pénznem = `rate` egység cél pénznem. */
  readonly rate: string;
  readonly rateDate: string;
  readonly source: string;
}

export interface MetricInputView {
  readonly name: string;
  readonly labelHu: string;
  /** Formázatlan decimális szöveg; `null`, ha a bemenet hiányzott. */
  readonly value: string | null;
}

export interface FormulaView {
  readonly id: FormulaId;
  readonly nameHu: string;
  readonly abbreviation: string | null;
  readonly descriptionHu: string;
  readonly formulaText: string;
}

export interface MetricView {
  /** Stabil kulcs a soron / kártyán belül (pl. `pe`, `revenue`). */
  readonly id: string;
  readonly labelHu: string;
  /** A képlet metaadata; a forrásból átvett (közölt) sornál `null`. */
  readonly formula: FormulaView | null;
  /** Formázatlan decimális szöveg; `missing` és `not_meaningful` állapotban `null`. */
  readonly value: string | null;
  readonly unit: MetricUnit;
  readonly currency: string | null;
  readonly status: MetricStatus;
  /** A hiány vagy az N/É oka magyarul (pl. „Nem értelmezhető – negatív EPS.”). */
  readonly reasonHu: string | null;
  readonly reason: CalcFailureReason | null;
  /** Növekedésnél nem pozitív bázis kontextusa: `TURNAROUND`, `LOSS_NARROWED`, `LOSS_WIDENED`. */
  readonly context: string | null;
  readonly warnings: readonly { readonly code: string; readonly messageHu: string }[];
  readonly inputs: readonly MetricInputView[];
  /** A számítás időszaki alapja (pl. „TTM”, „FY 2025”), ha van. */
  readonly basisHu: string | null;
  readonly provenance: ProvenanceView | null;
  readonly fxNotes: readonly FxNoteView[];
}

export interface PeriodColumnView {
  readonly key: string;
  /** Pl. „FY 2025”, „2026 Q3”, „TTM”. */
  readonly labelHu: string;
  readonly periodType: PeriodType;
  readonly fiscalPeriod: FiscalPeriod;
  readonly fiscalYear: number | null;
  readonly endDate: string;
  readonly currency: string;
  readonly accountingStandard: string;
  readonly isRestated: boolean;
}

export interface TableRowView {
  readonly id: string;
  readonly labelHu: string;
  readonly unit: MetricUnit;
  /** A cellák az oszlopokkal azonos sorrendben. */
  readonly cells: readonly MetricView[];
}

export type TablePeriodType = 'FY' | 'Q' | 'TTM';

export interface MetricTableView {
  readonly periodType: TablePeriodType;
  /** Időrendben (a legrégebbi balra). */
  readonly columns: readonly PeriodColumnView[];
  readonly rows: readonly TableRowView[];
  readonly provenance: ProvenanceView | null;
  /** Ha nincs megjeleníthető oszlop: a magyarázat (pl. „A forrás nem közöl negyedéves adatot.”). */
  readonly emptyReasonHu: string | null;
}

export interface StockHeaderView {
  readonly instrumentId: string;
  readonly name: string;
  readonly countryCode: string | null;
  readonly identifiers: readonly { readonly idType: string; readonly value: string }[];
  readonly listing: {
    readonly id: string;
    readonly symbol: string;
    readonly exchangeMic: string;
    readonly exchangeName: string;
    readonly tradingCurrency: string;
  } | null;
  readonly price: MetricView;
  readonly previousClose: MetricView;
  readonly dailyChange: MetricView;
  readonly quoteTime: string | null;
  readonly quoteDelay: DataDelay | null;
  /** 1: hivatalos bejelentés (A) · 2: aggregátor (B) · 3: csak ár / alapadat · `null`: nincs adat. */
  readonly coverageTier: 1 | 2 | 3 | null;
  /** Az adat frissessége: a legutóbbi lekérés (árfolyam vagy kimutatás) időbélyege. */
  readonly lastFetchedAt: string | null;
  /** Elavult: az árfolyam lekérése 3 napnál régebbi. */
  readonly isStale: boolean;
  readonly statementCurrency: string | null;
}

export interface StockOverviewView {
  readonly facts: readonly MetricView[];
  /** `false`: nincs tárolt kimutatás – a fundamentum-alapú mutatók hiányoznak (üres állapot magyarázattal). */
  readonly hasStatements: boolean;
  readonly profile: {
    readonly sector: string | null;
    readonly industry: string | null;
    readonly countryCode: string | null;
  };
}

/** A „Jelenlegi értékeltség” mutatói (Értékeltség fül, FR-STK-07). */
export interface ValuationView {
  readonly metrics: readonly MetricView[];
  /** Az ár-alapú mutatók eredménybázisa (pl. „TTM” vagy „FY 2025 (TTM nem számolható)”). */
  readonly earningsBasisHu: string | null;
}

export interface GrowthView {
  readonly table: MetricTableView;
  /** S-46 DOL-összefoglaló (medián, min–max) – csak ≥ 3 érvényes évpárnál. */
  readonly operatingLeverageSummary: {
    readonly median: string;
    readonly min: string;
    readonly max: string;
    readonly validPairCount: number;
  } | null;
}

/** Árfolyamgrafikon-időszak (FR-STK-09): 1H = 1 hónap … 10É = 10 év, MAX = a teljes tárolt idősor. */
export type PriceRangeKey = '1M' | '3M' | '6M' | 'YTD' | '1Y' | '3Y' | '5Y' | '10Y' | 'MAX';

export interface PriceRangeView {
  readonly key: PriceRangeKey;
  readonly labelHu: string;
  /** Csak akkor aktív, ha az idősor eléri az időszak kezdőnapját (legfeljebb 5 kereskedési nap eltéréssel). */
  readonly available: boolean;
  /** A grafikon első megjelenített napja (a kiválasztott kezdőpont); nem elérhetőnél `null`. */
  readonly startDate: string | null;
  /** X-11: az időszak teljes hozama. */
  readonly periodReturn: MetricView | null;
  /** X-11: évesített hozam (csak 1 évnél hosszabb időszaknál). */
  readonly annualizedReturn: MetricView | null;
}

export interface PriceHistoryView {
  readonly currency: string | null;
  /** Időrendben; formázatlan decimális szöveg (osztalékkal igazított záróár, ha a forrás adja). */
  readonly points: readonly { readonly date: string; readonly close: string }[];
  /** A napi felbontás első napja; korábban heti pontok (nem USA-jegyzés hosszú múltja). */
  readonly dailyFrom: string | null;
  readonly ranges: readonly PriceRangeView[];
  readonly provenance: ProvenanceView | null;
  /** X-16: a sor nem volt felosztásra igazítva – ezeknél a felosztásoknál a korábbi árakat igazítottuk. */
  readonly splitAdjustments: readonly { readonly date: string; readonly factor: string }[];
  /** `false`: a felosztástörténet még nincs lekérve – a felosztás előtti árak igazítatlanok lehetnek. */
  readonly splitHistoryKnown: boolean;
}

/** A részvénylista egy sora (T-07-12): az elsődleges jegyzés ára és napi változása. */
export interface StockListItemView {
  readonly instrumentId: string;
  readonly name: string;
  readonly symbol: string;
  readonly exchangeMic: string;
  readonly exchangeName: string;
  readonly tradingCurrency: string;
  readonly price: MetricView;
  readonly dailyChange: MetricView;
  readonly quoteTime: string | null;
}

export interface StockListView {
  readonly stocks: readonly StockListItemView[];
  /** A felhasználó legutóbb megnyitott részvényei (a legfrissebb elöl). */
  readonly recent: readonly (StockListItemView & { readonly lastViewedAt: string })[];
}

export type StockSection =
  | 'overview'
  | 'financials'
  | 'growth'
  | 'profitability'
  | 'balance-sheet'
  | 'cash-flow'
  | 'valuation';
