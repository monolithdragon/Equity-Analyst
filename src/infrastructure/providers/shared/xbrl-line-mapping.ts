/**
 * XBRL-címkék → belső kimutatássorok (a `docs/05_DATABASE_DESIGN.md` 5.6 oszlopnevei). Közös a SEC EDGAR
 * (US GAAP és IFRS / 20-F) és a filings.xbrl.org (ESEF, IFRS) adapterében: az `ifrs-full` címkék azonosak.
 *
 * - Prioritási lista: időszakonként az első olyan címke adja az értéket, amelyhez van tény.
 * - Csak a közvetlenül közölt érték kerül át; a normalizáló NEM számol (összeadás, kivonás a domain dolga).
 *   Ezért nincs pl. `ebitda`, `free_cash_flow_reported`, és a `change_in_working_capital` is kimarad
 *   (a US GAAP `IncreaseDecreaseInOperatingCapital` előjele fordított jelentésű – félreérthető lenne).
 * - Előjel: a kiáramlás-sorok (`OUTFLOW_LINES`) pozitív nagyságként tárolódnak (DB-konvenció). A SEC-adatban
 *   ezek pozitívak (AAPL, SAP), az ESEF-ben viszont a kibocsátók eltérően tagolnak (OTP 2025: a befizetett adó
 *   negatív, az osztalék pozitív) → a normalizáló ezekre abszolút értéket vesz. Ismert korlát: egy valódi
 *   nettó visszatérítés (pl. adó-visszatérítés) is kiáramlásként jelenik meg.
 * - A címkék valódi AAPL (US GAAP), SAP (IFRS, 20-F) és OTP (ESEF) adatokon ellenőrizve (2026-12-19).
 */

export type StatementKind = 'incomeStatement' | 'balanceSheet' | 'cashFlow';
/** duration: időszakra vonatkozó tény (start–end); instant: fordulónapi állapot (csak end). */
export type FactKind = 'duration' | 'instant';
/** money: a beszámolási pénznemben · perShare: pénznem/részvény · shares: darabszám */
export type ValueKind = 'money' | 'perShare' | 'shares';

export interface LineMapping {
  readonly statement: StatementKind;
  readonly line: string;
  readonly factKind: FactKind;
  readonly valueKind: ValueKind;
  readonly usGaap: readonly string[];
  readonly ifrs: readonly string[];
}

const income = (
  line: string,
  usGaap: readonly string[],
  ifrs: readonly string[],
  valueKind: ValueKind = 'money',
): LineMapping => ({
  statement: 'incomeStatement',
  line,
  factKind: 'duration',
  valueKind,
  usGaap,
  ifrs,
});

const balance = (
  line: string,
  usGaap: readonly string[],
  ifrs: readonly string[],
  valueKind: ValueKind = 'money',
): LineMapping => ({
  statement: 'balanceSheet',
  line,
  factKind: 'instant',
  valueKind,
  usGaap,
  ifrs,
});

const cashFlow = (
  line: string,
  usGaap: readonly string[],
  ifrs: readonly string[],
): LineMapping => ({
  statement: 'cashFlow',
  line,
  factKind: 'duration',
  valueKind: 'money',
  usGaap,
  ifrs,
});

export const LINE_MAPPINGS: readonly LineMapping[] = [
  // --- Eredménykimutatás ---
  income(
    'revenue',
    [
      'Revenues',
      'RevenueFromContractWithCustomerExcludingAssessedTax',
      'RevenueFromContractWithCustomerIncludingAssessedTax',
      'SalesRevenueNet',
    ],
    ['Revenue'],
  ),
  income(
    'cost_of_revenue',
    ['CostOfRevenue', 'CostOfGoodsAndServicesSold', 'CostOfGoodsSold'],
    ['CostOfSales'],
  ),
  income('gross_profit', ['GrossProfit'], ['GrossProfit']),
  income(
    'research_development',
    ['ResearchAndDevelopmentExpense'],
    ['ResearchAndDevelopmentExpense'],
  ),
  income('selling_general_admin', ['SellingGeneralAndAdministrativeExpense'], []),
  income('operating_expenses', ['OperatingExpenses'], []),
  income('operating_income', ['OperatingIncomeLoss'], ['ProfitLossFromOperatingActivities']),
  income(
    'interest_expense',
    ['InterestExpense', 'InterestExpenseNonoperating'],
    ['InterestExpense'],
  ),
  income('interest_income', ['InvestmentIncomeInterest'], []),
  income('other_non_operating_income', ['NonoperatingIncomeExpense'], []),
  income(
    'pretax_income',
    [
      'IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest',
      'IncomeLossFromContinuingOperationsBeforeIncomeTaxesMinorityInterestAndIncomeLossFromEquityMethodInvestments',
    ],
    ['ProfitLossBeforeTax'],
  ),
  income('income_tax', ['IncomeTaxExpenseBenefit'], ['IncomeTaxExpenseContinuingOperations']),
  income('net_income', ['ProfitLoss', 'NetIncomeLoss'], ['ProfitLoss']),
  income(
    'net_income_attributable_parent',
    ['NetIncomeLoss'],
    ['ProfitLossAttributableToOwnersOfParent'],
  ),
  income('preferred_dividends', ['PreferredStockDividendsIncomeStatementImpact'], []),
  income('eps_basic', ['EarningsPerShareBasic'], ['BasicEarningsLossPerShare'], 'perShare'),
  income('eps_diluted', ['EarningsPerShareDiluted'], ['DilutedEarningsLossPerShare'], 'perShare'),
  income(
    'weighted_shares_basic',
    ['WeightedAverageNumberOfSharesOutstandingBasic'],
    ['WeightedAverageShares'],
    'shares',
  ),
  income(
    'weighted_shares_diluted',
    ['WeightedAverageNumberOfDilutedSharesOutstanding'],
    ['AdjustedWeightedAverageShares'],
    'shares',
  ),

  // --- Mérleg (fordulónapi állapot) ---
  balance(
    'cash_and_equivalents',
    ['CashAndCashEquivalentsAtCarryingValue'],
    ['CashAndCashEquivalents'],
  ),
  balance('short_term_investments', ['ShortTermInvestments', 'MarketableSecuritiesCurrent'], []),
  balance('receivables', ['AccountsReceivableNetCurrent'], ['TradeAndOtherCurrentReceivables']),
  balance('inventory', ['InventoryNet'], ['Inventories']),
  balance('total_current_assets', ['AssetsCurrent'], ['CurrentAssets']),
  balance(
    'ppe_net',
    ['PropertyPlantAndEquipmentNet'],
    ['PropertyPlantAndEquipment', 'PropertyPlantAndEquipmentIncludingRightofuseAssets'],
  ),
  balance('goodwill', ['Goodwill'], ['Goodwill']),
  balance(
    'intangible_assets',
    ['IntangibleAssetsNetExcludingGoodwill'],
    ['IntangibleAssetsOtherThanGoodwill'],
  ),
  balance('total_non_current_assets', ['AssetsNoncurrent'], ['NoncurrentAssets']),
  balance('total_assets', ['Assets'], ['Assets']),
  balance('accounts_payable', ['AccountsPayableCurrent'], ['TradeAndOtherCurrentPayables']),
  balance(
    'short_term_debt',
    ['DebtCurrent'],
    ['CurrentBorrowingsAndCurrentPortionOfNoncurrentBorrowings'],
  ),
  // A `DebtCurrent` összetevői: ha csak ezeket közli a kibocsátó (pl. Apple), az összeget a domain számolja (S-19).
  balance('commercial_paper', ['CommercialPaper'], []),
  balance('current_portion_long_term_debt', ['LongTermDebtCurrent'], []),
  balance('total_current_liabilities', ['LiabilitiesCurrent'], ['CurrentLiabilities']),
  balance('long_term_debt', ['LongTermDebtNoncurrent'], ['LongtermBorrowings']),
  balance('lease_liabilities', [], ['LeaseLiabilities']),
  balance('total_non_current_liabilities', ['LiabilitiesNoncurrent'], ['NoncurrentLiabilities']),
  balance('total_liabilities', ['Liabilities'], ['Liabilities']),
  balance('preferred_equity', ['PreferredStockValue'], []),
  balance('minority_interest', ['MinorityInterest'], ['NoncontrollingInterests']),
  balance(
    'total_equity',
    [
      'StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest',
      'StockholdersEquity',
    ],
    ['Equity'],
  ),
  balance(
    'equity_attributable_parent',
    ['StockholdersEquity'],
    ['EquityAttributableToOwnersOfParent'],
  ),
  balance('shares_outstanding', ['CommonStockSharesOutstanding'], [], 'shares'),

  // --- Cash flow (a kiáramlások pozitív nagyságként) ---
  cashFlow(
    'operating_cash_flow',
    [
      'NetCashProvidedByUsedInOperatingActivities',
      'NetCashProvidedByUsedInOperatingActivitiesContinuingOperations',
    ],
    ['CashFlowsFromUsedInOperatingActivities'],
  ),
  cashFlow(
    'capital_expenditure',
    ['PaymentsToAcquirePropertyPlantAndEquipment'],
    [
      'PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities',
      // Tágabb: az immateriális javak beszerzését is tartalmazza (a SAP így közli) – docs/07_DATA_SOURCES.md 3.2.
      'PurchaseOfPropertyPlantAndEquipmentIntangibleAssetsOtherThanGoodwillInvestmentPropertyAndOtherNoncurrentAssets',
    ],
  ),
  cashFlow(
    'depreciation_amortization',
    [
      'DepreciationDepletionAndAmortization',
      'DepreciationAmortizationAndAccretionNet',
      'DepreciationAndAmortization',
    ],
    ['AdjustmentsForDepreciationAndAmortisationExpense'],
  ),
  cashFlow(
    'stock_based_compensation',
    ['ShareBasedCompensation'],
    ['AdjustmentsForSharebasedPayments'],
  ),
  cashFlow(
    'dividends_paid',
    ['PaymentsOfDividends', 'PaymentsOfDividendsCommonStock'],
    [
      'DividendsPaidClassifiedAsFinancingActivities',
      'DividendsPaidToEquityHoldersOfParentClassifiedAsFinancingActivities',
    ],
  ),
  cashFlow(
    'debt_issued',
    ['ProceedsFromIssuanceOfLongTermDebt'],
    ['ProceedsFromBorrowingsClassifiedAsFinancingActivities'],
  ),
  cashFlow(
    'debt_repayment',
    ['RepaymentsOfLongTermDebt'],
    ['RepaymentsOfBorrowingsClassifiedAsFinancingActivities'],
  ),
  cashFlow(
    'share_repurchase',
    ['PaymentsForRepurchaseOfCommonStock'],
    ['PaymentsToAcquireOrRedeemEntitysShares'],
  ),
  cashFlow(
    'interest_paid',
    ['InterestPaidNet'],
    ['InterestPaidClassifiedAsOperatingActivities', 'InterestPaidClassifiedAsFinancingActivities'],
  ),
  cashFlow(
    'income_taxes_paid',
    ['IncomeTaxesPaidNet', 'IncomeTaxesPaid'],
    ['IncomeTaxesPaidRefundClassifiedAsOperatingActivities'],
  ),
];

/** Az időszakokat ezek a sorok „horgonyozzák”: csak az a duration-időszak kerül be, amelyhez ezekből van tény. */
export const ANCHOR_LINES: readonly string[] = [
  'revenue',
  'net_income',
  'net_income_attributable_parent',
];

/** Kiáramlás-sorok: pozitív nagyságként tárolva (abszolút érték), a forrás előjel-konvenciójától függetlenül. */
export const OUTFLOW_LINES: ReadonlySet<string> = new Set([
  'capital_expenditure',
  'dividends_paid',
  'debt_repayment',
  'share_repurchase',
  'interest_paid',
  'income_taxes_paid',
]);
