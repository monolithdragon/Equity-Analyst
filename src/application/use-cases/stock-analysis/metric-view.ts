import type {
  FormulaView,
  FxNoteView,
  MetricStatus,
  MetricUnit,
  MetricView,
  ProvenanceView,
} from '@/application/dto/stock-analysis-view-model';
import { getFormulaInfo } from '@/domain/formulas/registry';
import type { CalcFailureReason, CalcResult, FormulaId } from '@/domain/shared/calc-result';
import { type Dec, toDecimalString } from '@/domain/shared/decimal';
import type { Money } from '@/domain/shared/money';

/** A képletbemenetek magyar címkéi (a `CalcResult.inputs` kulcsai); ismeretlen kulcsnál maga a kulcs látszik. */
const INPUT_LABELS_HU: Readonly<Record<string, string>> = {
  revenue: 'Árbevétel',
  revenueTtm: 'Árbevétel (TTM)',
  cogs: 'Értékesítés közvetlen költsége',
  grossProfit: 'Bruttó eredmény',
  operatingExpenses: 'Működési költségek',
  operatingIncome: 'Üzemi eredmény',
  netIncome: 'Nettó eredmény',
  nonOperatingIncome: 'Nem működési eredmény',
  interestExpense: 'Kamatráfordítás',
  incomeTax: 'Társasági adó',
  pretaxIncome: 'Adózás előtti eredmény',
  preferredDividends: 'Elsőbbségi osztalék',
  weightedShares: 'Súlyozott részvényszám',
  weightedSharesBasic: 'Súlyozott részvényszám (alap)',
  weightedSharesDiluted: 'Súlyozott részvényszám (hígított)',
  sharesOutstanding: 'Forgalomban lévő részvények',
  price: 'Árfolyam',
  eps: 'EPS (hígított)',
  forwardEps: 'Várható EPS',
  pe: 'P/E',
  epsGrowthRate: 'EPS-növekedés',
  marketCap: 'Piaci kapitalizáció',
  fcf: 'Szabad cash flow (FCF)',
  ocf: 'Működési cash flow',
  capex: 'Beruházás (CapEx)',
  purchasesOfPpe: 'Tárgyi eszköz beszerzése',
  dividendsPaid: 'Kifizetett osztalék',
  debtRepayment: 'Adósságtörlesztés',
  totalDebt: 'Teljes adósság',
  shortTermDebt: 'Rövid lejáratú adósság',
  longTermDebt: 'Hosszú lejáratú adósság',
  cashAndEquivalents: 'Pénzeszközök',
  equity: 'Saját tőke',
  equityAttributableToParent: 'Anyavállalatra jutó saját tőke',
  preferredEquity: 'Elsőbbségi tőke',
  minorityInterest: 'Kisebbségi részesedés',
  enterpriseValue: 'Vállalatérték (EV)',
  depreciationAmortization: 'Értékcsökkenés és amortizáció',
  annualDividendPerShare: 'Éves osztalék / részvény',
  totalAssets: 'Összes eszköz',
  totalLiabilities: 'Összes kötelezettség',
  currentAssets: 'Forgóeszközök',
  nonCurrentAssets: 'Befektetett eszközök',
  currentLiabilities: 'Rövid lejáratú kötelezettségek',
  nonCurrentLiabilities: 'Hosszú lejáratú kötelezettségek',
  equityClosing: 'Saját tőke (záró)',
  equityOpening: 'Saját tőke (nyitó)',
  totalAssetsClosing: 'Összes eszköz (záró)',
  totalAssetsOpening: 'Összes eszköz (nyitó)',
  ebit: 'EBIT (üzemi eredmény)',
  effectiveTaxRate: 'Effektív adókulcs',
  normalizedTaxRate: 'Normalizált adókulcs',
  taxRateUsed: 'Felhasznált adókulcs',
  totalEquityClosing: 'Teljes saját tőke (záró)',
  totalDebtClosing: 'Teljes adósság (záró)',
  cashClosing: 'Pénzeszközök (záró)',
  totalEquityOpening: 'Teljes saját tőke (nyitó)',
  totalDebtOpening: 'Teljes adósság (nyitó)',
  cashOpening: 'Pénzeszközök (nyitó)',
  current: 'Tárgyidőszak',
  previous: 'Előző időszak',
  revenueCurrent: 'Árbevétel (tárgyév)',
  revenuePrevious: 'Árbevétel (előző év)',
  operatingIncomeCurrent: 'Üzemi eredmény (tárgyév)',
  operatingIncomePrevious: 'Üzemi eredmény (előző év)',
  startPrice: 'Előző záróár',
  endPrice: 'Aktuális ár',
  reported: 'A forrás által közölt érték',
  reportedValue: 'A forrás által közölt érték',
  commercialPaper: 'Kereskedelmi papír',
  currentPortionOfLongTermDebt: 'Hosszú lejáratú adósság rövid lejáratú része',
  reportedShares: 'A forrás által közölt részvényszám',
  periodShares: 'Az időszak részvényszáma',
  factor: 'Felosztási szorzó',
};

/** Ezeknél az okoknál a mutató kiszámolható lenne, de félrevezető → „N/É”; a többi ok hiányzó adat → „—”. */
const NOT_MEANINGFUL_REASONS: ReadonlySet<CalcFailureReason> = new Set([
  'NOT_MEANINGFUL',
  'NEGATIVE_BASE',
  'ZERO_DENOMINATOR',
  'NEGATIVE_DENOMINATOR',
]);

/** Dátummal paraméterezett bemenetek (X-16): `split_2020-08-31`, `referenceShares_2020-09-26`. */
const DATED_INPUTS: readonly [RegExp, (date: string) => string][] = [
  [/^split_(\d{4}-\d{2}-\d{2})$/, (date) => `Felosztás szorzója (${huDate(date)})`],
  [
    /^referenceShares_(\d{4}-\d{2}-\d{2})$/,
    (date) => `Felosztás utáni részvényszám (${huDate(date)})`,
  ],
];
const huDate = (iso: string) => `${iso.slice(0, 4)}. ${iso.slice(5, 7)}. ${iso.slice(8, 10)}.`;

export function inputLabelHu(name: string): string {
  const known = INPUT_LABELS_HU[name];
  if (known) return known;
  for (const [pattern, label] of DATED_INPUTS) {
    const match = pattern.exec(name);
    if (match?.[1]) return label(match[1]);
  }
  return name;
}

const MISSING_PREFIX = 'Hiányzó bemenet: ';

/** A domain hiányüzenetében a bemenetek angol kulcsai helyett a magyar címkék (pl. `totalDebt` → „Teljes adósság”). */
export function localizeReason(messageHu: string): string {
  if (!messageHu.startsWith(MISSING_PREFIX)) return messageHu;
  const rest = messageHu.slice(MISSING_PREFIX.length);
  const end = rest.indexOf('. ');
  const names = end === -1 ? rest.replace(/\.$/, '') : rest.slice(0, end);
  const tail = end === -1 ? '.' : rest.slice(end);
  return `${MISSING_PREFIX}${names
    .split(', ')
    .map((name) => inputLabelHu(name))
    .join(', ')}${tail}`;
}

export function formulaView(id: FormulaId): FormulaView {
  const info = getFormulaInfo(id);
  return {
    id,
    nameHu: info.nameHu,
    abbreviation: info.abbreviation,
    descriptionHu: info.descriptionHu,
    formulaText: info.formulaText,
  };
}

export interface MetricMeta {
  readonly id: string;
  readonly labelHu: string;
  readonly basisHu?: string | null;
  readonly provenance?: ProvenanceView | null;
  readonly fxNotes?: readonly FxNoteView[];
  /** A sikeres eredmény a forrás által közölt érték (pl. `sumWithReported`) → `actual`, nem `derived`. */
  readonly reported?: boolean;
  /** A hiba esetére: az eredmény pénzneme (a sikeres eredmény a mértékegységből tudja). */
  readonly currency?: string | null;
}

function isMoney(value: unknown): value is Money {
  return typeof value === 'object' && value !== null && 'amount' in value && 'currency' in value;
}

function unitOf(kind: string): MetricUnit {
  switch (kind) {
    case 'money':
    case 'money_per_share':
    case 'ratio':
    case 'multiple':
    case 'shares':
    case 'percentage_points':
      return kind;
    default:
      return 'number';
  }
}

/** Egy képlet eredménye → megjelenítési modell (érték szövegként, állapot, ok, bemenetek, forrás). */
export function metricFromCalc(result: CalcResult<Dec | Money>, meta: MetricMeta): MetricView {
  const formula = formulaView(result.formulaId);
  const inputs = Object.entries(result.inputs).map(([name, value]) => ({
    name,
    labelHu: inputLabelHu(name),
    value,
  }));
  const common = {
    id: meta.id,
    labelHu: meta.labelHu,
    formula,
    inputs,
    basisHu: meta.basisHu ?? null,
    provenance: meta.provenance ?? null,
    fxNotes: meta.fxNotes ?? [],
  };
  if (!result.ok) {
    const status: MetricStatus = NOT_MEANINGFUL_REASONS.has(result.reason)
      ? 'not_meaningful'
      : 'missing';
    return {
      ...common,
      value: null,
      unit: unitOf(getFormulaInfo(result.formulaId).unit),
      currency: meta.currency ?? null,
      status,
      reasonHu: localizeReason(result.messageHu),
      reason: result.reason,
      context: result.context ?? null,
      warnings: [],
    };
  }
  const value = result.value;
  const estimate = result.warnings.some((item) => item.code === 'ESTIMATE_BASED');
  return {
    ...common,
    value: toDecimalString(isMoney(value) ? value.amount : value),
    unit: unitOf(result.unit.kind),
    currency: 'currency' in result.unit ? result.unit.currency : null,
    status: estimate ? 'estimate' : meta.reported ? 'actual' : 'derived',
    reasonHu: null,
    reason: null,
    context: null,
    warnings: result.warnings,
  };
}

/** A forrásból átvett (nem számolt) érték, pl. egy kimutatássor. `null` → hiányzó adat, soha nem 0. */
export function reportedMetric(
  value: Money | Dec | null,
  unit: MetricUnit,
  meta: MetricMeta,
): MetricView {
  const missing = value === null;
  return {
    id: meta.id,
    labelHu: meta.labelHu,
    formula: null,
    value: missing ? null : toDecimalString(isMoney(value) ? value.amount : value),
    unit,
    currency: isMoney(value) ? value.currency : (meta.currency ?? null),
    status: missing ? 'missing' : 'actual',
    reasonHu: missing ? 'A forrás nem közölte ezt az adatot.' : null,
    reason: missing ? 'MISSING_INPUT' : null,
    context: null,
    warnings: [],
    inputs: [],
    basisHu: meta.basisHu ?? null,
    provenance: meta.provenance ?? null,
    fxNotes: meta.fxNotes ?? [],
  };
}

/** Nincs adatforrás egy mezőhöz (pl. béta, float): hiányzó adat a megadott okkal. */
export function unavailableMetric(
  unit: MetricUnit,
  meta: MetricMeta & { readonly reasonHu: string },
): MetricView {
  return { ...reportedMetric(null, unit, meta), reasonHu: meta.reasonHu };
}
