import type { NormalizedStatementPeriod } from '@/application/ports/financial-statements-provider';
import type { InstrumentCandidate } from '@/application/ports/instrument-search-provider';
import type { DividendEvent, PriceBar, PriceRange } from '@/application/ports/market-data-provider';
import type { CurrencyCode } from '@/domain/shared/currency';
import { type Dec, dec } from '@/domain/shared/decimal';
import { createPeriod, type FiscalPeriod, isIsoDate, type Period } from '@/domain/shared/period';
import { toCurrencyCode } from '@/infrastructure/providers/shared/currency-input';
import { toDecimalInput } from '@/infrastructure/providers/shared/decimal-input';
import {
  LINE_MAPPINGS,
  OUTFLOW_LINES,
  type StatementKind,
} from '@/infrastructure/providers/shared/xbrl-line-mapping';
import type { FmpEodBar, FmpSearchResult, FmpStatementRow } from './schemas';

/** USA-tőzsdék: itt a szimbólum maga a ticker (pl. `BRK-B`); máshol a pont utáni rész a tőzsde (pl. `SAP.DE`). */
const US_MICS = new Set(['XNYS', 'XNAS', 'ARCX', 'XASE', 'BATS']);

/** JSON-szám vagy decimális szöveg → `Dec`, egyébként `null`. */
export const fmpDecimal = (value: unknown): Dec | null => {
  const text = toDecimalInput(value);
  return text === null ? null : dec(text);
};

// ---------------------------------------------------------------------------------------------
// Keresés
// ---------------------------------------------------------------------------------------------

/**
 * FMP-keresési találatok → jelöltek. A tőzsde az FMP `exchange` mezőjéből (`provider_exchange_codes`, `fmp`);
 * a le nem képezhető helyszín (OTC, CRYPTO, JNB, BSE …) kimarad. A pénznem a közös normalizálóval
 * (`GBp` → `GBX`; `ZAc`, `ILA` → nem támogatott). Az FMP nem adja a típust → `instrumentType: null`.
 * Ugyanaz a szimbólum csak egyszer (a `search-symbol` és a `search-name` átfedése).
 */
export function normalizeFmpSearch(
  results: readonly FmpSearchResult[],
  exchangeCodes: ReadonlyMap<string, string>,
): InstrumentCandidate[] {
  const seen = new Set<string>();
  const candidates: InstrumentCandidate[] = [];
  for (const result of results) {
    const providerSymbol = result.symbol.trim();
    const exchangeMic = result.exchange ? exchangeCodes.get(result.exchange) : undefined;
    if (!exchangeMic || providerSymbol.length === 0 || seen.has(providerSymbol)) continue;
    seen.add(providerSymbol);
    const suffixed = /^(.+)\.[A-Z]{1,3}$/.exec(providerSymbol);
    const ticker = !US_MICS.has(exchangeMic) && suffixed ? suffixed[1] : providerSymbol;
    candidates.push({
      name: result.name?.trim() || ticker,
      symbol: ticker,
      exchangeMic,
      tradingCurrency: toCurrencyCode(result.currency),
      instrumentType: null,
      isin: null,
      figi: null,
      shareClassFigi: null,
      providerSymbol,
    });
  }
  return candidates;
}

// ---------------------------------------------------------------------------------------------
// Idősor, osztalék
// ---------------------------------------------------------------------------------------------

export function normalizeFmpBars(bars: readonly FmpEodBar[], range: PriceRange): PriceBar[] {
  const result: PriceBar[] = [];
  for (const bar of bars) {
    if (!isIsoDate(bar.date) || bar.date < range.from || bar.date > range.to) continue;
    const close = fmpDecimal(bar.close);
    if (!close || close.isNegative()) continue;
    result.push({
      date: bar.date,
      open: fmpDecimal(bar.open),
      high: fmpDecimal(bar.high),
      low: fmpDecimal(bar.low),
      close,
      adjustedClose: null,
      volume: fmpDecimal(bar.volume),
    });
  }
  return result.sort((a, b) => a.date.localeCompare(b.date));
}

/** Az FMP `dividend` mezője a nem igazított összeg (az `adjDividend` a splitekre igazított – azt a domain számolja). */
export function normalizeFmpDividends(
  rows: readonly { date: string; paymentDate?: string | null; dividend: number }[],
  currency: CurrencyCode,
): DividendEvent[] {
  const events: DividendEvent[] = [];
  for (const row of rows) {
    const amount = fmpDecimal(row.dividend);
    if (!isIsoDate(row.date) || !amount || !amount.isPositive() || amount.isZero()) continue;
    const payDate = row.paymentDate && isIsoDate(row.paymentDate) ? row.paymentDate : null;
    events.push({ exDate: row.date, payDate, amount, currency, dividendType: 'regular' });
  }
  return events.sort((a, b) => b.exDate.localeCompare(a.exDate));
}

// ---------------------------------------------------------------------------------------------
// Kimutatások (eredménykimutatás + mérleg + cash flow)
// ---------------------------------------------------------------------------------------------

export type FmpStatementKind = 'incomeStatement' | 'balanceSheet' | 'cashFlow';

/**
 * FMP-mező → belső sor (a kulcsok a közös `xbrl-line-mapping.ts` sorai; teszt ellenőrzi). Az AAPL FY2026
 * értékein a SEC-kel összevetve (2026-12-19). Szándékosan kimarad:
 * - `ebitda`, `ebit`, `freeCashFlow`, `netDebt`, `totalDebt` (számolt értékek – a domain dolga);
 * - `incomeTaxesPaid`, `interestPaid` (AAPL: 0, a SEC szerint 34 588 M – megbízhatatlan);
 * - `longTermNetDebtIssuance` (nettó, nem törlesztés), `changeInWorkingCapital` (előjel-konvenció);
 * - `intangibleAssets` (a SEC-ben nem ellenőrizhető), `depreciationAndAmortization` az eredménykimutatásban
 *   (a közös sorlistában a cash flow-hoz tartozik).
 * Az FMP `netIncome` a tulajdonosokra jutó eredmény (AAPL: 132 175 M = SEC `NetIncomeLoss`).
 */
export const FMP_STATEMENT_FIELDS: Readonly<
  Record<
    FmpStatementKind,
    { readonly endpoint: string; readonly fields: Readonly<Record<string, string>> }
  >
> = {
  incomeStatement: {
    endpoint: 'income-statement',
    fields: {
      revenue: 'revenue',
      cost_of_revenue: 'costOfRevenue',
      gross_profit: 'grossProfit',
      research_development: 'researchAndDevelopmentExpenses',
      selling_general_admin: 'sellingGeneralAndAdministrativeExpenses',
      operating_expenses: 'operatingExpenses',
      operating_income: 'operatingIncome',
      interest_expense: 'interestExpense',
      interest_income: 'interestIncome',
      pretax_income: 'incomeBeforeTax',
      income_tax: 'incomeTaxExpense',
      net_income_attributable_parent: 'netIncome',
      eps_basic: 'eps',
      eps_diluted: 'epsDiluted',
      weighted_shares_basic: 'weightedAverageShsOut',
      weighted_shares_diluted: 'weightedAverageShsOutDil',
    },
  },
  balanceSheet: {
    endpoint: 'balance-sheet-statement',
    fields: {
      cash_and_equivalents: 'cashAndCashEquivalents',
      short_term_investments: 'shortTermInvestments',
      receivables: 'accountsReceivables',
      inventory: 'inventory',
      total_current_assets: 'totalCurrentAssets',
      ppe_net: 'propertyPlantEquipmentNet',
      goodwill: 'goodwill',
      total_non_current_assets: 'totalNonCurrentAssets',
      total_assets: 'totalAssets',
      accounts_payable: 'accountPayables',
      short_term_debt: 'shortTermDebt',
      total_current_liabilities: 'totalCurrentLiabilities',
      long_term_debt: 'longTermDebt',
      lease_liabilities: 'capitalLeaseObligations',
      total_non_current_liabilities: 'totalNonCurrentLiabilities',
      total_liabilities: 'totalLiabilities',
      preferred_equity: 'preferredStock',
      minority_interest: 'minorityInterest',
      total_equity: 'totalEquity',
      equity_attributable_parent: 'totalStockholdersEquity',
    },
  },
  cashFlow: {
    endpoint: 'cash-flow-statement',
    fields: {
      operating_cash_flow: 'netCashProvidedByOperatingActivities',
      capital_expenditure: 'capitalExpenditure',
      depreciation_amortization: 'depreciationAndAmortization',
      stock_based_compensation: 'stockBasedCompensation',
      dividends_paid: 'netDividendsPaid',
      share_repurchase: 'commonStockRepurchased',
    },
  },
};

const ANCHORS = ['revenue', 'net_income_attributable_parent'] as const;
const FMP_PERIODS: Readonly<Record<string, { type: 'FY' | 'Q'; fiscalPeriod: FiscalPeriod }>> = {
  FY: { type: 'FY', fiscalPeriod: 'FY' },
  Q1: { type: 'Q', fiscalPeriod: 'Q1' },
  Q2: { type: 'Q', fiscalPeriod: 'Q2' },
  Q3: { type: 'Q', fiscalPeriod: 'Q3' },
  Q4: { type: 'Q', fiscalPeriod: 'Q4' },
};

function emptyLines(statement: StatementKind): Record<string, Dec | null> {
  return Object.fromEntries(
    LINE_MAPPINGS.filter((mapping) => mapping.statement === statement).map((mapping) => [
      mapping.line,
      null,
    ]),
  );
}

const rowKey = (row: FmpStatementRow) => `${row.period}|${row.date}`;

/**
 * FMP-kimutatások → normalizált időszakok. Az időszakot az eredménykimutatás adja; a mérleg és a cash flow
 * ugyanarra az időszakra (FMP `period` + `date`) és pénznemre illeszkedve tölti a saját sorait.
 * - **Az FMP a hiányzó adatot 0-val tölti ki** (AAPL FY2026 `interestExpense: 0`, a SEC-ben nincs ilyen tény)
 *   → a pontosan 0 érték „nincs adat” (`null`).
 * - **Az FMP a kiáramlásokat negatívan adja** (capex −9 041 M) → a kiáramlás-sorok abszolút értékek.
 * - A pénzügyi évet és negyedévet az FMP adja; a kezdőnap nem ismert.
 */
export function normalizeFmpStatements(
  rows: Readonly<Partial<Record<FmpStatementKind, readonly FmpStatementRow[]>>>,
  symbol: string,
): NormalizedStatementPeriod[] {
  const byKind = {
    balanceSheet: new Map((rows.balanceSheet ?? []).map((row) => [rowKey(row), row])),
    cashFlow: new Map((rows.cashFlow ?? []).map((row) => [rowKey(row), row])),
  };
  const periods: NormalizedStatementPeriod[] = [];

  for (const income of rows.incomeStatement ?? []) {
    const kind = FMP_PERIODS[income.period];
    const currency = toCurrencyCode(income.reportedCurrency);
    const fiscalYear = Number(income.fiscalYear);
    if (!kind || !currency || !isIsoDate(income.date) || !Number.isInteger(fiscalYear)) continue;

    let period: Period;
    try {
      period = createPeriod({ ...kind, fiscalYear, startDate: null, endDate: income.date });
    } catch {
      continue;
    }

    const lines: Record<StatementKind, Record<string, Dec | null>> = {
      incomeStatement: emptyLines('incomeStatement'),
      balanceSheet: emptyLines('balanceSheet'),
      cashFlow: emptyLines('cashFlow'),
    };
    const lineSources: Record<string, string> = {};
    const sources: [FmpStatementKind, FmpStatementRow | undefined][] = [
      ['incomeStatement', income],
      ['balanceSheet', byKind.balanceSheet.get(rowKey(income))],
      ['cashFlow', byKind.cashFlow.get(rowKey(income))],
    ];
    for (const [statement, row] of sources) {
      if (!row || toCurrencyCode(row.reportedCurrency) !== currency) continue;
      const { endpoint, fields } = FMP_STATEMENT_FIELDS[statement];
      for (const [line, field] of Object.entries(fields)) {
        const value = fmpDecimal(row[field]);
        if (!value || value.isZero()) continue;
        lines[statement][line] = OUTFLOW_LINES.has(line) ? value.abs() : value;
        lineSources[line] = `fmp:${endpoint}.${field}`;
      }
    }
    if (!ANCHORS.some((line) => lines.incomeStatement[line] != null)) continue;

    const filedAt = income.filingDate && isIsoDate(income.filingDate) ? income.filingDate : null;
    periods.push({
      period,
      currency,
      accountingStandard: 'UNKNOWN',
      sourceRef: `fmp:${symbol}`,
      filedAt,
      isRestated: false,
      lineSources,
      incomeStatement: lines.incomeStatement,
      balanceSheet: lines.balanceSheet,
      cashFlow: lines.cashFlow,
    });
  }
  return periods.sort((a, b) => b.period.endDate.localeCompare(a.period.endDate));
}
