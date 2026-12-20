import type {
  NormalizedStatementPeriod,
  StatementRequest,
} from '@/application/ports/financial-statements-provider';
import type { CurrencyCode } from '@/domain/shared/currency';
import type { Dec } from '@/domain/shared/decimal';
import {
  createPeriod,
  type FiscalPeriod,
  type IsoDate,
  isIsoDate,
  type Period,
} from '@/domain/shared/period';
import { toCurrencyCode } from '@/infrastructure/providers/shared/currency-input';
import { fiscalMonthEnd } from '@/infrastructure/providers/shared/fiscal-calendar';
import {
  LINE_MAPPINGS,
  OUTFLOW_LINES,
  type StatementKind,
} from '@/infrastructure/providers/shared/xbrl-line-mapping';
import { avDecimal } from './normalize';
import type { StatementReports } from './schemas';

export type AvStatementFunction = 'INCOME_STATEMENT' | 'BALANCE_SHEET' | 'CASH_FLOW';

/**
 * Alpha Vantage mező → belső sor (a kulcsok a `shared/xbrl-line-mapping.ts` sorai; ezt teszt ellenőrzi).
 * Szándékosan kimarad: `ebitda`, `ebit` (az aggregátor számolja – a domain dolga), `longTermDebt` (a lejáró
 * részt is tartalmazhatja), `proceedsFromRepurchaseOfEquity` (előjele és jelentése nem egyértelmű).
 * Az AV `netIncome` mezője a TULAJDONOSOKRA jutó eredmény (SAP 2025: 7161 M = SEC ProfitLossAttributableToOwnersOfParent).
 */
export const AV_FIELD_MAP: Readonly<
  Record<
    AvStatementFunction,
    { statement: StatementKind; fields: Readonly<Record<string, string>> }
  >
> = {
  INCOME_STATEMENT: {
    statement: 'incomeStatement',
    fields: {
      revenue: 'totalRevenue',
      cost_of_revenue: 'costOfRevenue',
      gross_profit: 'grossProfit',
      research_development: 'researchAndDevelopment',
      selling_general_admin: 'sellingGeneralAndAdministrative',
      operating_expenses: 'operatingExpenses',
      operating_income: 'operatingIncome',
      interest_expense: 'interestExpense',
      interest_income: 'interestIncome',
      other_non_operating_income: 'otherNonOperatingIncome',
      pretax_income: 'incomeBeforeTax',
      income_tax: 'incomeTaxExpense',
      net_income_attributable_parent: 'netIncome',
    },
  },
  BALANCE_SHEET: {
    statement: 'balanceSheet',
    fields: {
      cash_and_equivalents: 'cashAndCashEquivalentsAtCarryingValue',
      short_term_investments: 'shortTermInvestments',
      receivables: 'currentNetReceivables',
      inventory: 'inventory',
      total_current_assets: 'totalCurrentAssets',
      ppe_net: 'propertyPlantEquipment',
      goodwill: 'goodwill',
      intangible_assets: 'intangibleAssetsExcludingGoodwill',
      total_non_current_assets: 'totalNonCurrentAssets',
      total_assets: 'totalAssets',
      accounts_payable: 'currentAccountsPayable',
      short_term_debt: 'shortTermDebt',
      total_current_liabilities: 'totalCurrentLiabilities',
      long_term_debt: 'longTermDebtNoncurrent',
      lease_liabilities: 'capitalLeaseObligations',
      total_non_current_liabilities: 'totalNonCurrentLiabilities',
      total_liabilities: 'totalLiabilities',
      equity_attributable_parent: 'totalShareholderEquity',
      shares_outstanding: 'commonStockSharesOutstanding',
    },
  },
  CASH_FLOW: {
    statement: 'cashFlow',
    fields: {
      operating_cash_flow: 'operatingCashflow',
      capital_expenditure: 'capitalExpenditures',
      depreciation_amortization: 'depreciationDepletionAndAmortization',
      stock_based_compensation: 'stockBasedCompensation',
      dividends_paid: 'dividendPayout',
      share_repurchase: 'paymentsForRepurchaseOfCommonStock',
    },
  },
};

const ANCHORS = ['revenue', 'net_income_attributable_parent'] as const;

interface Draft {
  readonly type: 'FY' | 'Q';
  readonly end: IsoDate;
  currency: CurrencyCode;
  readonly lines: Record<StatementKind, Record<string, Dec | null>>;
  readonly lineSources: Record<string, string>;
}

function emptyLines(statement: StatementKind): Record<string, Dec | null> {
  return Object.fromEntries(
    LINE_MAPPINGS.filter((mapping) => mapping.statement === statement).map((mapping) => [
      mapping.line,
      null,
    ]),
  );
}

function fiscalYearEndMonth(annualEnds: readonly IsoDate[]): number | null {
  const counts = new Map<number, number>();
  for (const end of annualEnds) {
    const { month } = fiscalMonthEnd(end);
    counts.set(month, (counts.get(month) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? null;
}

function toPeriod(type: 'FY' | 'Q', end: IsoDate, fyeMonth: number): Period | null {
  const { year, month } = fiscalMonthEnd(end);
  let fiscalPeriod: FiscalPeriod = 'FY';
  let fiscalYear = year;
  if (type === 'Q') {
    const monthsAfterYearEnd = (month - fyeMonth + 12) % 12;
    if (monthsAfterYearEnd % 3 !== 0) return null;
    fiscalPeriod = `Q${monthsAfterYearEnd === 0 ? 4 : monthsAfterYearEnd / 3}` as FiscalPeriod;
    fiscalYear = month > fyeMonth ? year + 1 : year;
  }
  try {
    // Az AV nem adja meg a kezdőnapot.
    return createPeriod({ type, fiscalPeriod, fiscalYear, startDate: null, endDate: end });
  } catch {
    return null;
  }
}

/**
 * A három AV-kimutatás (ami megérkezett) → normalizált időszakok. Időszakonként a jelentés pénzneme
 * (`reportedCurrency`); ha egy kimutatás más pénznemű, az a sor kimarad. A kiáramlás-sorok abszolút értékek.
 * Negyedévek csak akkor, ha az éves jelentésekből az évzáró hónap ismert. Számtani származtatás nincs.
 */
export function normalizeAvStatements(
  reports: Partial<Readonly<Record<AvStatementFunction, StatementReports>>>,
  request: StatementRequest,
  symbol: string,
): NormalizedStatementPeriod[] {
  const drafts = new Map<string, Draft>();
  const annualEnds = new Set<IsoDate>();

  for (const fn of ['INCOME_STATEMENT', 'BALANCE_SHEET', 'CASH_FLOW'] as const) {
    const source = reports[fn];
    if (!source) continue;
    const { statement, fields } = AV_FIELD_MAP[fn];
    for (const [type, rows] of [
      ['FY', source.annualReports],
      ['Q', source.quarterlyReports],
    ] as const) {
      for (const row of rows) {
        const end = row.fiscalDateEnding;
        const currency = toCurrencyCode(row.reportedCurrency);
        if (!end || !isIsoDate(end) || !currency) continue;
        if (type === 'FY') annualEnds.add(end);
        const key = `${type}|${end}`;
        let draft = drafts.get(key);
        if (!draft) {
          draft = {
            type,
            end,
            currency,
            lines: {
              incomeStatement: emptyLines('incomeStatement'),
              balanceSheet: emptyLines('balanceSheet'),
              cashFlow: emptyLines('cashFlow'),
            },
            lineSources: {},
          };
          drafts.set(key, draft);
        } else if (draft.currency !== currency) {
          continue;
        }
        for (const [line, field] of Object.entries(fields)) {
          const value = avDecimal(row[field]);
          if (value === null) continue;
          draft.lines[statement][line] = OUTFLOW_LINES.has(line) ? value.abs() : value;
          draft.lineSources[line] = `alpha_vantage:${fn}.${field}`;
        }
      }
    }
  }

  const fyeMonth = fiscalYearEndMonth([...annualEnds]);
  if (fyeMonth === null) return [];

  const periods: NormalizedStatementPeriod[] = [];
  for (const draft of drafts.values()) {
    if (!request.periodTypes.includes(draft.type)) continue;
    if (!ANCHORS.some((line) => draft.lines.incomeStatement[line] != null)) continue;
    const period = toPeriod(draft.type, draft.end, fyeMonth);
    if (!period) continue;
    periods.push({
      period,
      currency: draft.currency,
      accountingStandard: 'UNKNOWN',
      sourceRef: `alpha_vantage:${symbol}`,
      filedAt: null,
      isRestated: false,
      lineSources: draft.lineSources,
      incomeStatement: draft.lines.incomeStatement,
      balanceSheet: draft.lines.balanceSheet,
      cashFlow: draft.lines.cashFlow,
    });
  }

  periods.sort((a, b) => b.period.endDate.localeCompare(a.period.endDate));
  const perType = new Map<string, number>();
  return periods.filter((entry) => {
    const used = perType.get(entry.period.type) ?? 0;
    if (used >= request.limit) return false;
    perType.set(entry.period.type, used + 1);
    return true;
  });
}
