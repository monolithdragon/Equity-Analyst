import type {
  MetricUnit,
  MetricView,
  TableRowView,
} from '@/application/dto/stock-analysis-view-model';
import {
  debtToEquity,
  equity,
  netCash,
  netDebt,
  shortTermDebt,
  totalAssets,
  totalDebt,
  totalLiabilities,
} from '@/domain/formulas/stock/balance-sheet';
import {
  capex,
  fcfAfterDividend,
  fcfAfterDividendAndDebt,
  fcfConversion,
  fcfMargin,
  operatingCashFlow,
  simplifiedFcf,
} from '@/domain/formulas/stock/cash-flow';
import { growthRate, operatingLeverage } from '@/domain/formulas/stock/growth';
import {
  eps,
  grossMargin,
  grossProfit,
  netIncome,
  netMargin,
  operatingIncome,
  operatingMargin,
  returnOnAssets,
  returnOnEquity,
} from '@/domain/formulas/stock/profitability';
import { effectiveTaxRate, roic } from '@/domain/formulas/stock/roic';
import type { CalcResult } from '@/domain/shared/calc-result';
import type { Dec } from '@/domain/shared/decimal';
import type { Money } from '@/domain/shared/money';
import { type MetricMeta, metricFromCalc, reportedMetric } from './metric-view';
import type { PeriodData, StatementKind } from './statement-data';

/** Egy cella kiszámítása: az oszlop időszaka és (ha van) az előző összevethető időszak. */
type CellBuilder = (
  period: PeriodData,
  previous: PeriodData | null,
  meta: MetricMeta,
) => MetricView;

interface RowSpec {
  readonly id: string;
  readonly labelHu: string;
  readonly unit: MetricUnit;
  readonly build: CellBuilder;
}

function meta(
  spec: RowSpec,
  period: PeriodData,
  kind: StatementKind | null,
  line: string | null,
): MetricMeta {
  return {
    id: spec.id,
    labelHu: spec.labelHu,
    basisHu: period.column.labelHu,
    provenance: period.provenance(kind, line),
    currency: period.currency,
  };
}

/** A forrás által közölt sor; TTM-oszlopban az X-14 aggregálás eredménye (visszakövethető negyedévekkel). */
function line(kind: StatementKind, lineId: string): CellBuilder {
  return (period, _previous, cellMeta) => {
    const withSource = { ...cellMeta, provenance: period.provenance(kind, lineId) };
    const ttm = period.lineCalc(kind, lineId);
    if (ttm !== null) return metricFromCalc(ttm, withSource);
    return reportedMetric(period.money(kind, lineId), 'money', withSource);
  };
}

function shareLine(kind: StatementKind, lineId: string): CellBuilder {
  return (period, _previous, cellMeta) => {
    const withSource = { ...cellMeta, provenance: period.provenance(kind, lineId) };
    // Felosztásra igazított részvényszám: az X-16 eredménye (eredeti érték és szorzó a bemenetek között).
    const adjusted = period.lineCalc(kind, lineId);
    if (adjusted !== null) return metricFromCalc(adjusted, withSource);
    return reportedMetric(period.shares(kind, lineId), 'shares', withSource);
  };
}

function derived(
  compute: (period: PeriodData, previous: PeriodData | null) => CalcResult<Dec | Money>,
  options: { readonly reportedWhenPresent?: (period: PeriodData) => boolean } = {},
): CellBuilder {
  return (period, previous, cellMeta) =>
    metricFromCalc(compute(period, previous), {
      ...cellMeta,
      reported: options.reportedWhenPresent?.(period) ?? false,
    });
}

/**
 * „A közölt érték az elsődleges” olyan soroknál, ahol a részekből való számolás a forrásban nem teljes
 * (pl. nettó eredmény kisebbségi részesedéssel, EPS): közölt érték → `actual` a képlet metaadatával;
 * hiányában a domain képlete → `derived`.
 */
function preferReported(
  kind: StatementKind,
  lineIds: string | readonly string[],
  compute: (period: PeriodData) => CalcResult<Dec | Money>,
): CellBuilder {
  const ids = typeof lineIds === 'string' ? [lineIds] : lineIds;
  return (period, _previous, cellMeta) => {
    // TTM-oszlop: az X-14 aggregálás az elsődleges (az első aggregálható sor; hiba esetén annak oka látszik).
    // Felosztásra igazított sornál ugyanígy az X-16 eredménye; a forrásjelölés a sor saját forrássorával.
    const ttms = ids.map((id) => period.lineCalc(kind, id));
    if (ttms[0] !== null) {
      const index = Math.max(
        0,
        ttms.findIndex((result) => result !== null && result.ok),
      );
      return metricFromCalc(ttms[index] as CalcResult<Money>, {
        ...cellMeta,
        provenance: period.provenance(kind, ids[index] ?? ids[0] ?? null),
      });
    }
    const reportedId = ids.find((id) => period.money(kind, id) !== null);
    const calculated = metricFromCalc(compute(period), cellMeta);
    if (reportedId === undefined) return calculated;
    return {
      ...reportedMetric(period.money(kind, reportedId), calculated.unit, {
        ...cellMeta,
        provenance: period.provenance(kind, reportedId),
      }),
      formula: calculated.formula,
      inputs: calculated.inputs,
    };
  };
}

// ── Közös bemenetek ─────────────────────────────────────────────────────────────────────────

const IS = 'incomeStatement';
const BS = 'balanceSheet';
const CF = 'cashFlow';

const m = (period: PeriodData, kind: StatementKind, lineId: string) => period.money(kind, lineId);
const revenue = (p: PeriodData) => m(p, IS, 'revenue');

export const grossProfitOf = (p: PeriodData) =>
  grossProfit(revenue(p), m(p, IS, 'cost_of_revenue'), m(p, IS, 'gross_profit'));
export const operatingIncomeOf = (p: PeriodData) => {
  const gross = grossProfitOf(p);
  return operatingIncome(
    gross.ok ? gross.value : null,
    m(p, IS, 'operating_expenses'),
    m(p, IS, 'operating_income'),
  );
};
/** Az anyavállalat részvényeseire jutó nettó eredmény, ennek hiányában a teljes nettó eredmény. */
export const reportedNetIncome = (p: PeriodData) =>
  m(p, IS, 'net_income_attributable_parent') ?? m(p, IS, 'net_income');
export const netIncomeOf = (p: PeriodData): CalcResult<Money> => {
  const operating = operatingIncomeOf(p);
  return netIncome(
    {
      operatingIncome: operating.ok ? operating.value : null,
      nonOperatingIncome: m(p, IS, 'other_non_operating_income'),
      interestExpense: m(p, IS, 'interest_expense'),
      incomeTax: m(p, IS, 'income_tax'),
    },
    reportedNetIncome(p),
  );
};
const value = <T>(result: CalcResult<T>): T | null => (result.ok ? result.value : null);
/** S-06: a közölt (anyavállalatra jutó) nettó eredmény, hiányában a részekből számolt. */
export const netIncomeValue = (p: PeriodData): Money | null => value(netIncomeOf(p));
/** S-16 / S-17: a közölt összeg, hiányában a rövid és hosszú lejáratú részek összege. */
export const totalAssetsOf = (p: PeriodData) =>
  totalAssets(
    m(p, BS, 'total_current_assets'),
    m(p, BS, 'total_non_current_assets'),
    m(p, BS, 'total_assets'),
  );
export const totalLiabilitiesOf = (p: PeriodData) =>
  totalLiabilities(
    m(p, BS, 'total_current_liabilities'),
    m(p, BS, 'total_non_current_liabilities'),
    m(p, BS, 'total_liabilities'),
  );
const equityFromTotals = (p: PeriodData) =>
  equity(value(totalAssetsOf(p)), value(totalLiabilitiesOf(p)));

export const dilutedEpsOf = (p: PeriodData): Money | null =>
  m(p, IS, 'eps_diluted') ?? value(epsOf(p, 'diluted'));
const epsOf = (p: PeriodData, variant: 'basic' | 'diluted') =>
  eps(
    {
      netIncome: netIncomeValue(p),
      preferredDividends: m(p, IS, 'preferred_dividends'),
      weightedSharesBasic: p.shares(IS, 'weighted_shares_basic'),
      weightedSharesDiluted: p.shares(IS, 'weighted_shares_diluted'),
    },
    variant,
  );

/** Rövid lejáratú adósság: a közölt `DebtCurrent`, hiányában a részek összege (S-19 bemenete, pl. Apple). */
export const shortTermDebtCalc = (p: PeriodData) =>
  shortTermDebt(
    m(p, BS, 'commercial_paper'),
    m(p, BS, 'current_portion_long_term_debt'),
    m(p, BS, 'short_term_debt'),
  );
export const shortTermDebtOf = (p: PeriodData): Money | null => value(shortTermDebtCalc(p));
export const totalDebtOf = (p: PeriodData) =>
  totalDebt({
    shortTermDebt: shortTermDebtOf(p),
    longTermDebt: m(p, BS, 'long_term_debt'),
  });
export const equityOf = (p: PeriodData): Money | null => {
  const reported = m(p, BS, 'total_equity');
  if (reported !== null) return reported;
  return value(equityFromTotals(p));
};
export const parentEquityOf = (p: PeriodData): Money | null =>
  m(p, BS, 'equity_attributable_parent') ?? equityOf(p);

/** CapEx pozitív nagyságként (S-23); a tárolt `capital_expenditure` már pozitív. */
export const capexOf = (p: PeriodData) => capex(m(p, CF, 'capital_expenditure'));
export const fcfOf = (p: PeriodData) =>
  simplifiedFcf(m(p, CF, 'operating_cash_flow'), value(capexOf(p)));
export const depreciationOf = (p: PeriodData) =>
  m(p, IS, 'depreciation_amortization') ?? m(p, CF, 'depreciation_amortization');

// ── Táblázatok sorai ────────────────────────────────────────────────────────────────────────

export const FINANCIALS_ROWS: readonly RowSpec[] = [
  { id: 'revenue', labelHu: 'Árbevétel', unit: 'money', build: line(IS, 'revenue') },
  {
    id: 'cost_of_revenue',
    labelHu: 'Értékesítés közvetlen költsége',
    unit: 'money',
    build: line(IS, 'cost_of_revenue'),
  },
  {
    id: 'gross_profit',
    labelHu: 'Bruttó eredmény',
    unit: 'money',
    build: preferReported(IS, 'gross_profit', grossProfitOf),
  },
  {
    id: 'gross_margin',
    labelHu: 'Bruttó árrés',
    unit: 'ratio',
    build: derived((p) => grossMargin(value(grossProfitOf(p)), revenue(p))),
  },
  {
    id: 'operating_expenses',
    labelHu: 'Működési költségek',
    unit: 'money',
    build: line(IS, 'operating_expenses'),
  },
  {
    id: 'operating_income',
    labelHu: 'Üzemi eredmény',
    unit: 'money',
    build: preferReported(IS, 'operating_income', operatingIncomeOf),
  },
  {
    id: 'operating_margin',
    labelHu: 'Üzemi árrés',
    unit: 'ratio',
    build: derived((p) => operatingMargin(value(operatingIncomeOf(p)), revenue(p))),
  },
  {
    id: 'net_income',
    labelHu: 'Nettó eredmény (anyavállalatra jutó)',
    unit: 'money',
    build: preferReported(IS, ['net_income_attributable_parent', 'net_income'], netIncomeOf),
  },
  {
    id: 'net_margin',
    labelHu: 'Nettó árrés',
    unit: 'ratio',
    build: derived((p) => netMargin(value(netIncomeOf(p)), revenue(p))),
  },
  {
    id: 'eps_basic',
    labelHu: 'EPS (alap)',
    unit: 'money_per_share',
    build: preferReported(IS, 'eps_basic', (p) => epsOf(p, 'basic')),
  },
  {
    id: 'eps_diluted',
    labelHu: 'EPS (hígított)',
    unit: 'money_per_share',
    build: preferReported(IS, 'eps_diluted', (p) => epsOf(p, 'diluted')),
  },
];

export const GROWTH_ROWS: readonly RowSpec[] = [
  {
    id: 'revenue_growth',
    labelHu: 'Árbevétel-növekedés',
    unit: 'ratio',
    build: derived((p, prev) =>
      growthRate('S-10', revenue(p), prev ? revenue(prev) : null, growthPeriods(p, prev)),
    ),
  },
  {
    id: 'net_income_growth',
    labelHu: 'Nettó eredmény növekedése',
    unit: 'ratio',
    build: derived((p, prev) =>
      growthRate(
        'S-11',
        value(netIncomeOf(p)),
        prev ? value(netIncomeOf(prev)) : null,
        growthPeriods(p, prev),
      ),
    ),
  },
  {
    id: 'eps_growth',
    labelHu: 'EPS-növekedés (hígított)',
    unit: 'ratio',
    build: derived((p, prev) =>
      growthRate('S-09', dilutedEpsOf(p), prev ? dilutedEpsOf(prev) : null, growthPeriods(p, prev)),
    ),
  },
];

/** S-46 – csak éves nézetben (évpárok). */
export const OPERATING_LEVERAGE_ROW: RowSpec = {
  id: 'operating_leverage',
  labelHu: 'Működési tőkeáttétel (DOL)',
  unit: 'multiple',
  build: derived((p, prev) =>
    operatingLeverage(
      revenue(p),
      prev ? revenue(prev) : null,
      value(operatingIncomeOf(p)),
      prev ? value(operatingIncomeOf(prev)) : null,
    ),
  ),
};

function growthPeriods(p: PeriodData, prev: PeriodData | null) {
  if (prev === null) return null;
  const toPeriod = (data: PeriodData) => ({
    type: data.column.periodType,
    fiscalPeriod: data.column.fiscalPeriod,
    fiscalYear: data.column.fiscalYear,
    startDate: null,
    endDate: data.column.endDate,
  });
  return { current: toPeriod(p), previous: toPeriod(prev) };
}

export const MARGIN_ROWS: readonly RowSpec[] = FINANCIALS_ROWS.filter((row) =>
  ['gross_margin', 'operating_margin', 'net_margin'].includes(row.id),
);

/** Megtérülési mutatók: csak éves nézetben (negyedéves értékük nem évesített, félrevezető lenne). */
export const RETURN_ROWS: readonly RowSpec[] = [
  {
    id: 'roic',
    labelHu: 'ROIC',
    unit: 'ratio',
    build: derived((p, prev) => {
      const snapshot = (data: PeriodData) => ({
        totalEquity: equityOf(data),
        totalDebt: value(totalDebtOf(data)),
        cashAndEquivalents: m(data, BS, 'cash_and_equivalents'),
      });
      return roic({
        ebit: value(operatingIncomeOf(p)),
        effectiveTaxRate: value(
          effectiveTaxRate(m(p, IS, 'income_tax'), m(p, IS, 'pretax_income')),
        ),
        closing: snapshot(p),
        opening: prev ? snapshot(prev) : null,
      });
    }),
  },
  {
    id: 'roe',
    labelHu: 'ROE',
    unit: 'ratio',
    build: derived((p, prev) =>
      returnOnEquity(netIncomeValue(p), parentEquityOf(p), prev ? parentEquityOf(prev) : null),
    ),
  },
  {
    id: 'roa',
    labelHu: 'ROA',
    unit: 'ratio',
    build: derived((p, prev) =>
      returnOnAssets(
        netIncomeValue(p),
        value(totalAssetsOf(p)),
        prev ? value(totalAssetsOf(prev)) : null,
      ),
    ),
  },
];

export const BALANCE_SHEET_ROWS: readonly RowSpec[] = [
  {
    id: 'cash_and_equivalents',
    labelHu: 'Pénzeszközök',
    unit: 'money',
    build: line(BS, 'cash_and_equivalents'),
  },
  {
    id: 'short_term_investments',
    labelHu: 'Rövid távú befektetések',
    unit: 'money',
    build: line(BS, 'short_term_investments'),
  },
  {
    id: 'total_assets',
    labelHu: 'Összes eszköz',
    unit: 'money',
    build: derived(totalAssetsOf, {
      reportedWhenPresent: (p) => m(p, BS, 'total_assets') !== null,
    }),
  },
  {
    id: 'total_liabilities',
    labelHu: 'Összes kötelezettség',
    unit: 'money',
    build: derived(totalLiabilitiesOf, {
      reportedWhenPresent: (p) => m(p, BS, 'total_liabilities') !== null,
    }),
  },
  {
    id: 'total_equity',
    labelHu: 'Saját tőke',
    unit: 'money',
    build: preferReported(BS, 'total_equity', equityFromTotals),
  },
  {
    id: 'equity_attributable_parent',
    labelHu: 'Anyavállalatra jutó saját tőke',
    unit: 'money',
    build: line(BS, 'equity_attributable_parent'),
  },
  {
    id: 'short_term_debt',
    labelHu: 'Rövid lejáratú adósság',
    unit: 'money',
    build: derived(shortTermDebtCalc, {
      reportedWhenPresent: (p) => m(p, BS, 'short_term_debt') !== null,
    }),
  },
  {
    id: 'long_term_debt',
    labelHu: 'Hosszú lejáratú adósság',
    unit: 'money',
    build: line(BS, 'long_term_debt'),
  },
  { id: 'total_debt', labelHu: 'Teljes adósság', unit: 'money', build: derived(totalDebtOf) },
  {
    id: 'net_debt',
    labelHu: 'Nettó adósság',
    unit: 'money',
    build: derived((p) =>
      netDebt({
        shortTermDebt: shortTermDebtOf(p),
        longTermDebt: m(p, BS, 'long_term_debt'),
        cashAndEquivalents: m(p, BS, 'cash_and_equivalents'),
      }),
    ),
  },
  {
    id: 'net_cash',
    labelHu: 'Nettó pénzeszköz',
    unit: 'money',
    build: derived((p) => netCash(m(p, BS, 'cash_and_equivalents'), value(totalDebtOf(p)))),
  },
  {
    id: 'debt_to_equity',
    labelHu: 'Adósság / saját tőke',
    unit: 'ratio',
    build: derived((p) => debtToEquity(value(totalDebtOf(p)), equityOf(p))),
  },
  {
    id: 'shares_outstanding',
    labelHu: 'Forgalomban lévő részvények',
    unit: 'shares',
    build: shareLine(BS, 'shares_outstanding'),
  },
];

export const CASH_FLOW_ROWS: readonly RowSpec[] = [
  {
    id: 'operating_cash_flow',
    labelHu: 'Működési cash flow (OCF)',
    unit: 'money',
    build: preferReported(CF, 'operating_cash_flow', (p) =>
      operatingCashFlow(
        {
          netIncome: m(p, IS, 'net_income'),
          depreciationAmortization: m(p, CF, 'depreciation_amortization'),
          otherNonCash: null,
          increaseInWorkingCapital: null,
        },
        m(p, CF, 'operating_cash_flow'),
      ),
    ),
  },
  { id: 'capex', labelHu: 'Beruházás (CapEx)', unit: 'money', build: derived(capexOf) },
  { id: 'free_cash_flow', labelHu: 'Szabad cash flow (FCF)', unit: 'money', build: derived(fcfOf) },
  {
    id: 'fcf_margin',
    labelHu: 'FCF-árrés',
    unit: 'ratio',
    build: derived((p) => fcfMargin(value(fcfOf(p)), revenue(p))),
  },
  {
    id: 'fcf_conversion',
    labelHu: 'FCF-konverzió',
    unit: 'ratio',
    build: derived((p) => fcfConversion(value(fcfOf(p)), netIncomeValue(p))),
  },
  {
    id: 'dividends_paid',
    labelHu: 'Kifizetett osztalék',
    unit: 'money',
    build: line(CF, 'dividends_paid'),
  },
  {
    id: 'fcf_after_dividend',
    labelHu: 'FCF osztalék után',
    unit: 'money',
    build: derived((p) => fcfAfterDividend(value(fcfOf(p)), m(p, CF, 'dividends_paid'))),
  },
  {
    id: 'fcf_after_dividend_and_debt',
    labelHu: 'FCF osztalék és adósságtörlesztés után',
    unit: 'money',
    build: derived((p) =>
      fcfAfterDividendAndDebt(
        value(fcfOf(p)),
        m(p, CF, 'dividends_paid'),
        m(p, CF, 'debt_repayment'),
      ),
    ),
  },
];

/**
 * Sorok × oszlopok. A `previousOf` adja egy oszlop összevethető előző időszakát (éves: az előző év;
 * negyedéves: az előző év azonos negyedéve), amely lehet a megjelenített tartományon kívül is.
 */
export function buildRows(
  specs: readonly RowSpec[],
  columns: readonly PeriodData[],
  previousOf: (period: PeriodData) => PeriodData | null,
): TableRowView[] {
  return specs.map((spec) => ({
    id: spec.id,
    labelHu: spec.labelHu,
    unit: spec.unit,
    cells: columns.map((period) =>
      spec.build(period, previousOf(period), meta(spec, period, null, null)),
    ),
  }));
}
