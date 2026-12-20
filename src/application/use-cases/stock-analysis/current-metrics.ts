import type {
  FxNoteView,
  MetricView,
  ProvenanceView,
} from '@/application/dto/stock-analysis-view-model';
import type { DividendEvent } from '@/application/ports/market-data-provider';
import type { StoredQuote } from '@/application/ports/repositories';
import { trailingDividendsPerShare } from '@/domain/financials/dividends';
import { toMainUnit } from '@/domain/fx/fx-conversion';
import { growthRate } from '@/domain/formulas/stock/growth';
import {
  dividendYield,
  enterpriseValue,
  evToEbitda,
  fcfYield,
  forwardPriceToEarnings,
  marketCap,
  peg,
  priceToBook,
  priceToEarnings,
  priceToFcf,
  priceToSales,
} from '@/domain/formulas/stock/valuation';
import type { CalcResult } from '@/domain/shared/calc-result';
import { type Money, money } from '@/domain/shared/money';
import type { IsoDate } from '@/domain/shared/period';
import type { FxConverter } from './fx-converter';
import { metricFromCalc, reportedMetric, unavailableMetric } from './metric-view';
import type { PeriodData } from './statement-data';
import {
  depreciationOf,
  dilutedEpsOf,
  fcfOf,
  operatingIncomeOf,
  parentEquityOf,
  totalDebtOf,
} from './tables';

export interface CurrentMetricsInput {
  readonly quote: StoredQuote | null;
  /** Éves időszakok időrendben. */
  readonly annual: readonly PeriodData[];
  /** Negyedéves időszakok időrendben. */
  readonly quarterly: readonly PeriodData[];
  readonly ttm: PeriodData | null;
  readonly dividends: readonly DividendEvent[];
  /** Az osztaléktörténet lekérésének ideje; `null`: soha nem kértük le → az osztalék hiányzó adat, nem 0. */
  readonly dividendsFetchedAt: string | null;
  readonly fx: FxConverter | null;
  readonly today: IsoDate;
}

export interface CurrentMetrics {
  readonly price: Money | null;
  /** Az eredmény-alapú mutatók időszaka (TTM, ha számolható; különben a legutóbbi pénzügyi év). */
  readonly earningsBasisHu: string | null;
  /** Van-e tárolt (éves vagy negyedéves) kimutatás. */
  readonly hasStatements: boolean;
  readonly byId: Readonly<Record<CurrentMetricId, MetricView>>;
}

export type CurrentMetricId =
  | 'market_cap'
  | 'enterprise_value'
  | 'pe'
  | 'forward_pe'
  | 'price_to_fcf'
  | 'price_to_sales'
  | 'price_to_book'
  | 'ev_to_ebitda'
  | 'dividend_yield'
  | 'peg'
  | 'fcf_yield'
  | 'eps'
  | 'dividend_per_share'
  | 'shares_outstanding';

const value = <T>(result: CalcResult<T>): T | null => (result.ok ? result.value : null);

/** Az eredménybázis: TTM, ha a hígított EPS és az árbevétel vagy nettó eredmény TTM-ként ismert; különben a legutóbbi FY. */
function earningsBasis(input: CurrentMetricsInput): {
  period: PeriodData | null;
  labelHu: string | null;
} {
  const { ttm, annual } = input;
  if (ttm !== null && dilutedEpsOf(ttm) !== null) return { period: ttm, labelHu: 'TTM' };
  const latest = annual.at(-1) ?? null;
  if (latest === null) return { period: null, labelHu: null };
  return {
    period: latest,
    labelHu: `${latest.column.labelHu}${ttm === null ? ' (TTM nem számolható)' : ''}`,
  };
}

/** A legfrissebb mérleg (negyedéves vagy éves, amelyik későbbi). */
function latestBalance(input: CurrentMetricsInput): PeriodData | null {
  const candidates = [input.quarterly.at(-1), input.annual.at(-1)].filter(
    (item): item is PeriodData => item !== undefined,
  );
  return candidates.sort((a, b) => b.column.endDate.localeCompare(a.column.endDate))[0] ?? null;
}

/**
 * A jelenlegi értékeltség mutatói (FR-STK-07, S-12…S-32, X-03…X-06) és az Áttekintés ár-alapú adatai.
 * Az ár a kereskedési pénznem fő egységében (GBX → GBP); a kimutatásértékek erre váltva (FR-STK-11).
 */
export async function buildCurrentMetrics(input: CurrentMetricsInput): Promise<CurrentMetrics> {
  const price = input.quote
    ? toMainUnit(money(input.quote.quote.price, input.quote.quote.currency))
    : null;
  const priceProvenance: ProvenanceView | null = input.quote
    ? {
        providerId: input.quote.provenance.providerId,
        sourceRef: input.quote.provenance.sourceRef ?? null,
        fetchedAt: input.quote.provenance.fetchedAt,
        asOf: input.quote.quote.quoteTime,
        quality: input.quote.provenance.quality,
        delay: input.quote.quote.delay,
        lineSource: null,
      }
    : null;
  const basis = earningsBasis(input);
  const earnings = basis.period;
  const balance = latestBalance(input);
  const notes: FxNoteView[] = [];

  async function conv(amount: Money | null, period: PeriodData | null, inputName: string) {
    if (amount === null || period === null || input.fx === null) return amount;
    const converted = await input.fx.convert(amount, period.column.endDate, inputName);
    if (converted.note) notes.push(converted.note);
    return converted.value;
  }
  const e = earnings;
  const b = balance;
  const epsValue = await conv(e ? dilutedEpsOf(e) : null, e, 'eps');
  const revenueValue = await conv(
    e ? e.money('incomeStatement', 'revenue') : null,
    e,
    'revenueTtm',
  );
  const fcfValue = await conv(e ? value(fcfOf(e)) : null, e, 'fcf');
  const operatingIncomeValue = await conv(
    e ? value(operatingIncomeOf(e)) : null,
    e,
    'operatingIncome',
  );
  const depreciationValue = await conv(e ? depreciationOf(e) : null, e, 'depreciationAmortization');
  const debtValue = await conv(b ? value(totalDebtOf(b)) : null, b, 'totalDebt');
  const cashValue = await conv(
    b ? b.money('balanceSheet', 'cash_and_equivalents') : null,
    b,
    'cashAndEquivalents',
  );
  const preferredValue = await conv(
    b ? b.money('balanceSheet', 'preferred_equity') : null,
    b,
    'preferredEquity',
  );
  const minorityValue = await conv(
    b ? b.money('balanceSheet', 'minority_interest') : null,
    b,
    'minorityInterest',
  );
  const parentEquityValue = await conv(
    b ? parentEquityOf(b) : null,
    b,
    'equityAttributableToParent',
  );
  const shares = b ? b.shares('balanceSheet', 'shares_outstanding') : null;

  const notesFor = (...names: string[]) => notes.filter((note) => names.includes(note.inputName));
  const earningsMeta = (id: CurrentMetricId, labelHu: string, ...fxInputs: string[]) => ({
    id,
    labelHu,
    basisHu: basis.labelHu,
    provenance: e ? e.provenance(null, null) : null,
    fxNotes: notesFor(...fxInputs),
    currency: price?.currency ?? null,
  });
  const balanceMeta = (id: CurrentMetricId, labelHu: string, ...fxInputs: string[]) => ({
    id,
    labelHu,
    basisHu: b ? b.column.labelHu : null,
    provenance: b ? b.provenance(null, null) : null,
    fxNotes: notesFor(...fxInputs),
    currency: price?.currency ?? null,
  });

  const cap = marketCap(price, shares);
  const ev = enterpriseValue({
    marketCap: value(cap),
    totalDebt: debtValue,
    cashAndEquivalents: cashValue,
    preferredEquity: preferredValue,
    minorityInterest: minorityValue,
  });
  const pe = priceToEarnings(price, epsValue);

  // PEG: az EPS-növekedés a két utolsó pénzügyi év hígított EPS-éből (S-09), tényleges alapon.
  const [previousYear, lastYear] = input.annual.slice(-2);
  const epsGrowth =
    previousYear && lastYear && input.annual.length >= 2
      ? growthRate('S-09', dilutedEpsOf(lastYear), dilutedEpsOf(previousYear))
      : growthRate('S-09', null, null);

  // Osztalék: csak ténylegesen lekért osztaléktörténetből; az ex-date szerinti utolsó 12 hónap.
  const dividendCurrency = input.dividends[0]?.currency ?? price?.currency ?? null;
  const dps =
    input.dividendsFetchedAt === null || dividendCurrency === null
      ? null
      : trailingDividendsPerShare(
          input.dividends.map((event) => ({
            exDate: event.exDate,
            amount: money(event.amount, event.currency),
          })),
          input.today,
          dividendCurrency,
        );
  let dpsValue = dps ? value(dps) : null;
  if (dpsValue !== null && input.fx !== null) {
    const converted = await input.fx.convert(dpsValue, input.today, 'annualDividendPerShare');
    if (converted.note) notes.push(converted.note);
    dpsValue = converted.value;
  }
  const quoteMeta = (id: CurrentMetricId, labelHu: string, ...fxInputs: string[]) => ({
    id,
    labelHu,
    basisHu: 'Utolsó 12 hónap (ex-date)',
    provenance: priceProvenance,
    fxNotes: notesFor(...fxInputs),
    currency: price?.currency ?? null,
  });

  const forwardPe = metricFromCalc(
    forwardPriceToEarnings(price, null),
    earningsMeta('forward_pe', 'Forward P/E'),
  );

  const byId: Record<CurrentMetricId, MetricView> = {
    market_cap: metricFromCalc(cap, balanceMeta('market_cap', 'Piaci kapitalizáció')),
    enterprise_value: metricFromCalc(
      ev,
      balanceMeta(
        'enterprise_value',
        'Vállalatérték (EV)',
        'totalDebt',
        'cashAndEquivalents',
        'preferredEquity',
        'minorityInterest',
      ),
    ),
    pe: metricFromCalc(pe, earningsMeta('pe', 'P/E', 'eps')),
    forward_pe: { ...forwardPe, reasonHu: 'Nincs forrásunk elemzői EPS-becsléshez.' },
    price_to_fcf: metricFromCalc(
      priceToFcf(value(cap), fcfValue),
      earningsMeta('price_to_fcf', 'P/FCF', 'fcf'),
    ),
    price_to_sales: metricFromCalc(
      priceToSales(value(cap), revenueValue),
      earningsMeta('price_to_sales', 'P/S', 'revenueTtm'),
    ),
    price_to_book: metricFromCalc(
      priceToBook(value(cap), parentEquityValue),
      balanceMeta('price_to_book', 'P/B', 'equityAttributableToParent'),
    ),
    ev_to_ebitda: metricFromCalc(
      evToEbitda(value(ev), operatingIncomeValue, depreciationValue),
      earningsMeta(
        'ev_to_ebitda',
        'EV/EBITDA',
        'operatingIncome',
        'depreciationAmortization',
        'totalDebt',
        'cashAndEquivalents',
      ),
    ),
    dividend_yield: metricFromCalc(
      dividendYield(dpsValue, price),
      quoteMeta('dividend_yield', 'Osztalékhozam', 'annualDividendPerShare'),
    ),
    peg: metricFromCalc(peg(value(pe), value(epsGrowth), 'actual'), {
      ...earningsMeta('peg', 'PEG', 'eps'),
      basisHu: `${basis.labelHu ?? '—'} P/E · növekedés: ${lastYear?.column.labelHu ?? '—'} / ${previousYear?.column.labelHu ?? '—'}`,
    }),
    fcf_yield: metricFromCalc(
      fcfYield(fcfValue, value(cap)),
      earningsMeta('fcf_yield', 'FCF-hozam', 'fcf'),
    ),
    eps: reportedMetric(epsValue, 'money_per_share', earningsMeta('eps', 'EPS (hígított)', 'eps')),
    dividend_per_share:
      dps === null
        ? unavailableMetric('money_per_share', {
            ...quoteMeta('dividend_per_share', 'Osztalék / részvény (TTM)'),
            reasonHu: 'Nincs tárolt osztaléktörténet (a forrás nem adott adatot).',
          })
        : metricFromCalc(dps, quoteMeta('dividend_per_share', 'Osztalék / részvény (TTM)')),
    shares_outstanding: reportedMetric(shares, 'shares', {
      ...balanceMeta('shares_outstanding', 'Forgalomban lévő részvények'),
      provenance: b ? b.provenance('balanceSheet', 'shares_outstanding') : null,
    }),
  };
  if (dps === null) {
    byId.dividend_yield = {
      ...byId.dividend_yield,
      reasonHu: 'Nincs tárolt osztaléktörténet (a forrás nem adott adatot).',
    };
  }
  return {
    price,
    earningsBasisHu: basis.labelHu,
    hasStatements: input.annual.length > 0 || input.quarterly.length > 0,
    byId,
  };
}
