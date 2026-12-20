import type {
  NormalizedStatementPeriod,
  NormalizedStatements,
  StatementRequest,
} from '@/application/ports/financial-statements-provider';
import { type CurrencyCode, currencyCode, isCurrencyCode } from '@/domain/shared/currency';
import { type Dec, dec } from '@/domain/shared/decimal';
import {
  createPeriod,
  type FiscalPeriod,
  type IsoDate,
  type Period,
  type PeriodType,
} from '@/domain/shared/period';
import { toDecimalInput } from '@/infrastructure/providers/shared/decimal-input';
import {
  classifyDuration,
  fiscalMonthEnd,
} from '@/infrastructure/providers/shared/fiscal-calendar';
import {
  ANCHOR_LINES,
  LINE_MAPPINGS,
  type LineMapping,
  OUTFLOW_LINES,
  type StatementKind,
  type ValueKind,
} from '@/infrastructure/providers/shared/xbrl-line-mapping';
import type { CompanyFacts, SecFact } from './schemas';
import { SecFactSchema } from './schemas';

/** Csak az időszaki jelentések (éves, negyedéves; módosításaikkal). A 8-K, S-8 stb. tényei kimaradnak. */
const ALLOWED_FORMS = /^(10-K|10-Q|20-F|40-F)(\/A)?$/;

type Taxonomy = 'us-gaap' | 'ifrs-full';
const ACCOUNTING_STANDARD = { 'us-gaap': 'US_GAAP', 'ifrs-full': 'IFRS' } as const;

export type NormalizeFactsResult =
  | { readonly ok: true; readonly statements: NormalizedStatements }
  | { readonly ok: false; readonly code: 'NOT_FOUND'; readonly message: string };

/** Címke → mértékegység → időszakkulcs (`start|end`, instantnál `|end`) → tények. */
type FactIndex = Map<string, Map<string, Map<string, SecFact[]>>>;

interface CandidatePeriod {
  readonly start: IsoDate;
  readonly end: IsoDate;
  readonly type: 'FY' | 'Q';
}

const periodKey = (start: string | undefined, end: string) => `${start ?? ''}|${end}`;

function tagsOf(mapping: LineMapping, taxonomy: Taxonomy): readonly string[] {
  return taxonomy === 'us-gaap' ? mapping.usGaap : mapping.ifrs;
}

/** A felhasznált címkék tényei, egyenként validálva és az engedélyezett bejelentéstípusokra szűrve. */
function buildIndex(facts: CompanyFacts['facts'], taxonomy: Taxonomy): FactIndex {
  const index: FactIndex = new Map();
  const tags = new Set(LINE_MAPPINGS.flatMap((mapping) => tagsOf(mapping, taxonomy)));
  for (const tag of tags) {
    const units = facts[taxonomy]?.[tag]?.units;
    if (!units) continue;
    const byUnit = new Map<string, Map<string, SecFact[]>>();
    for (const [unit, rawFacts] of Object.entries(units)) {
      const byPeriod = new Map<string, SecFact[]>();
      for (const raw of rawFacts) {
        const parsed = SecFactSchema.safeParse(raw);
        if (!parsed.success || !ALLOWED_FORMS.test(parsed.data.form)) continue;
        const key = periodKey(parsed.data.start, parsed.data.end);
        const list = byPeriod.get(key);
        if (list) list.push(parsed.data);
        else byPeriod.set(key, [parsed.data]);
      }
      if (byPeriod.size > 0) byUnit.set(unit, byPeriod);
    }
    if (byUnit.size > 0) index.set(tag, byUnit);
  }
  return index;
}

function countFacts(
  index: FactIndex,
  tags: readonly string[],
  unitFilter: (unit: string) => boolean,
): number {
  let count = 0;
  for (const tag of tags) {
    for (const [unit, byPeriod] of index.get(tag) ?? []) {
      if (!unitFilter(unit)) continue;
      for (const list of byPeriod.values()) count += list.length;
    }
  }
  return count;
}

const anchorMappings = LINE_MAPPINGS.filter((mapping) => ANCHOR_LINES.includes(mapping.line));
const moneyMappings = LINE_MAPPINGS.filter((mapping) => mapping.valueKind === 'money');

/**
 * Beszámolási pénznem: a pénzösszeg-tények leggyakoribb ISO-egysége. Így a 20-F „kényelmi” átszámításai
 * (pl. SAP 2017: EUR mellett USD) kimaradnak. Egyenlőségnél a betűrendben első.
 */
function reportingCurrency(index: FactIndex, taxonomy: Taxonomy): CurrencyCode | null {
  const counts = new Map<string, number>();
  for (const mapping of moneyMappings) {
    for (const tag of tagsOf(mapping, taxonomy)) {
      for (const [unit, byPeriod] of index.get(tag) ?? []) {
        if (!isCurrencyCode(unit)) continue;
        let total = counts.get(unit) ?? 0;
        for (const list of byPeriod.values()) total += list.length;
        counts.set(unit, total);
      }
    }
  }
  const best = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  return best ? currencyCode(best[0]) : null;
}

function unitFor(valueKind: ValueKind, currency: CurrencyCode): string {
  if (valueKind === 'money') return currency;
  if (valueKind === 'perShare') return `${currency}/shares`;
  return 'shares';
}

function candidatePeriods(
  index: FactIndex,
  taxonomy: Taxonomy,
  currency: CurrencyCode,
): CandidatePeriod[] {
  const found = new Map<string, CandidatePeriod>();
  for (const mapping of anchorMappings) {
    const unit = unitFor(mapping.valueKind, currency);
    for (const tag of tagsOf(mapping, taxonomy)) {
      for (const list of index.get(tag)?.get(unit)?.values() ?? []) {
        const { start, end } = list[0];
        if (!start) continue;
        const type = classifyDuration(start, end);
        if (type) found.set(periodKey(start, end), { start, end, type });
      }
    }
  }
  return [...found.values()];
}

/** Az évzáró hónap: az éves időszakok leggyakoribb zárónapi hónapja (egyenlőségnél a legutóbbi évé). */
function fiscalYearEndMonth(periods: readonly CandidatePeriod[]): number | null {
  const annual = periods
    .filter((period) => period.type === 'FY')
    .sort((a, b) => b.end.localeCompare(a.end));
  if (annual.length === 0) return null;
  const counts = new Map<number, number>();
  for (const period of annual) {
    const { month } = fiscalMonthEnd(period.end);
    counts.set(month, (counts.get(month) ?? 0) + 1);
  }
  let best = fiscalMonthEnd(annual[0].end).month;
  for (const [month, count] of counts) {
    if (count > (counts.get(best) ?? 0)) best = month;
  }
  return best;
}

function toPeriod(candidate: CandidatePeriod, fyeMonth: number): Period | null {
  const { year, month } = fiscalMonthEnd(candidate.end);
  let type: PeriodType;
  let fiscalPeriod: FiscalPeriod;
  let fiscalYear: number;
  if (candidate.type === 'FY') {
    type = 'FY';
    fiscalPeriod = 'FY';
    fiscalYear = year;
  } else {
    const monthsAfterYearEnd = (month - fyeMonth + 12) % 12;
    if (monthsAfterYearEnd % 3 !== 0) return null;
    const quarter = monthsAfterYearEnd === 0 ? 4 : monthsAfterYearEnd / 3;
    type = 'Q';
    fiscalPeriod = `Q${quarter}` as FiscalPeriod;
    fiscalYear = month > fyeMonth ? year + 1 : year;
  }
  try {
    return createPeriod({
      type,
      fiscalPeriod,
      fiscalYear,
      startDate: candidate.start,
      endDate: candidate.end,
    });
  } catch {
    return null;
  }
}

interface PickedFact {
  readonly tag: string;
  readonly fact: SecFact;
  readonly value: Dec;
  readonly restated: boolean;
}

/** Az első olyan címke legújabb (legkésőbb bejelentett) ténye, amely az időszakhoz tartozik. */
function pickFact(
  index: FactIndex,
  mapping: LineMapping,
  taxonomy: Taxonomy,
  unit: string,
  candidate: CandidatePeriod,
): PickedFact | null {
  const key =
    mapping.factKind === 'duration'
      ? periodKey(candidate.start, candidate.end)
      : periodKey(undefined, candidate.end);
  for (const tag of tagsOf(mapping, taxonomy)) {
    const matching = index.get(tag)?.get(unit)?.get(key);
    if (!matching || matching.length === 0) continue;
    // A rendezés stabil: azonos bejelentési napnál a később szereplő tény marad a végén.
    const latest = [...matching].sort((a, b) => a.filed.localeCompare(b.filed)).at(-1);
    const text = latest ? toDecimalInput(latest.val) : null;
    if (!latest || text === null) continue;
    return {
      tag,
      fact: latest,
      // Kiáramlás-sor: pozitív nagyság (xbrl-line-mapping.ts, OUTFLOW_LINES).
      value: OUTFLOW_LINES.has(mapping.line) ? dec(text).abs() : dec(text),
      restated: new Set(matching.map((fact) => fact.val)).size > 1,
    };
  }
  return null;
}

function emptyLines(statement: StatementKind): Record<string, Dec | null> {
  return Object.fromEntries(
    LINE_MAPPINGS.filter((mapping) => mapping.statement === statement).map((mapping) => [
      mapping.line,
      null,
    ]),
  );
}

function buildPeriod(
  index: FactIndex,
  taxonomy: Taxonomy,
  currency: CurrencyCode,
  candidate: CandidatePeriod,
  period: Period,
): NormalizedStatementPeriod | null {
  const lines: Record<StatementKind, Record<string, Dec | null>> = {
    incomeStatement: emptyLines('incomeStatement'),
    balanceSheet: emptyLines('balanceSheet'),
    cashFlow: emptyLines('cashFlow'),
  };
  const lineSources: Record<string, string> = {};
  let latestFiling: SecFact | null = null;
  let isRestated = false;

  for (const mapping of LINE_MAPPINGS) {
    const picked = pickFact(
      index,
      mapping,
      taxonomy,
      unitFor(mapping.valueKind, currency),
      candidate,
    );
    if (!picked) continue;
    lines[mapping.statement][mapping.line] = picked.value;
    lineSources[mapping.line] = `${taxonomy}:${picked.tag}`;
    isRestated ||= picked.restated;
    if (!latestFiling || picked.fact.filed > latestFiling.filed) latestFiling = picked.fact;
  }

  const hasAnchor = ANCHOR_LINES.some((line) => lines.incomeStatement[line] != null);
  if (!hasAnchor) return null;

  return {
    period,
    currency,
    accountingStandard: ACCOUNTING_STANDARD[taxonomy],
    sourceRef: latestFiling?.accn ?? null,
    filedAt: latestFiling?.filed ?? null,
    isRestated,
    lineSources,
    incomeStatement: lines.incomeStatement,
    balanceSheet: lines.balanceSheet,
    cashFlow: lines.cashFlow,
  };
}

const filledLines = (period: NormalizedStatementPeriod): number =>
  [period.incomeStatement, period.balanceSheet, period.cashFlow].reduce(
    (sum, lines) => sum + Object.values(lines).filter((value) => value != null).length,
    0,
  );

/**
 * Időszaktípusonként és fordulónaponként egy időszak. A SEC-adatban ugyanaz az év eltérő kezdőnappal is
 * szerepelhet (SAP FY2017: 2017-01-01 és 2017-01-02 – T-06-17 élő próba); a tárolás kulcsa
 * (típus + fordulónap) ezt nem engedi. Az marad, amelyikben több sor van kitöltve, egyenlőségnél a később
 * bejelentett, végül a korábbi kezdőnapú (determinisztikus).
 */
export function keepOnePerPeriodEnd(
  periods: readonly NormalizedStatementPeriod[],
): NormalizedStatementPeriod[] {
  const best = new Map<string, NormalizedStatementPeriod>();
  for (const period of periods) {
    const key = `${period.period.type}|${period.period.endDate}`;
    const current = best.get(key);
    if (!current || isBetterPeriod(period, current)) best.set(key, period);
  }
  return [...best.values()];
}

function isBetterPeriod(
  candidate: NormalizedStatementPeriod,
  current: NormalizedStatementPeriod,
): boolean {
  const lines = filledLines(candidate) - filledLines(current);
  if (lines !== 0) return lines > 0;
  const filed = (candidate.filedAt ?? '').localeCompare(current.filedAt ?? '');
  if (filed !== 0) return filed > 0;
  return (candidate.period.startDate ?? '') < (current.period.startDate ?? '');
}

/**
 * SEC `companyfacts` → normalizált kimutatások (éves és negyedéves). A taxonómia (US GAAP vagy IFRS) az,
 * amelyikben több időszak-horgonyzó tény van. A kért időszaktípusonként a legutóbbi `limit` időszak, zárónap
 * szerint csökkenő sorrendben. Félév és TTM nem jön innen (a TTM-et a domain számolja).
 */
export function normalizeCompanyFacts(
  companyFacts: CompanyFacts,
  request: StatementRequest,
): NormalizeFactsResult {
  const taxonomies: Taxonomy[] = ['us-gaap', 'ifrs-full'];
  const indexes = taxonomies.map((taxonomy) => ({
    taxonomy,
    index: buildIndex(companyFacts.facts, taxonomy),
  }));
  const anchorTags = (taxonomy: Taxonomy) =>
    anchorMappings.flatMap((mapping) => tagsOf(mapping, taxonomy));
  const ranked = indexes
    .map((entry) => ({
      ...entry,
      count: countFacts(entry.index, anchorTags(entry.taxonomy), () => true),
    }))
    .filter((entry) => entry.count > 0)
    .sort((a, b) => b.count - a.count);
  const chosen = ranked[0];
  if (!chosen)
    return { ok: false, code: 'NOT_FOUND', message: 'no us-gaap or ifrs-full statement facts' };

  const { taxonomy, index } = chosen;
  const currency = reportingCurrency(index, taxonomy);
  if (!currency) return { ok: false, code: 'NOT_FOUND', message: 'no monetary facts' };

  const candidates = candidatePeriods(index, taxonomy, currency);
  const fyeMonth = fiscalYearEndMonth(candidates);
  if (fyeMonth === null) return { ok: false, code: 'NOT_FOUND', message: 'no annual period found' };

  const periods: NormalizedStatementPeriod[] = [];
  for (const candidate of candidates) {
    if (!request.periodTypes.includes(candidate.type)) continue;
    const period = toPeriod(candidate, fyeMonth);
    if (!period) continue;
    const built = buildPeriod(index, taxonomy, currency, candidate, period);
    if (built) periods.push(built);
  }

  const unique = keepOnePerPeriodEnd(periods);
  unique.sort((a, b) => b.period.endDate.localeCompare(a.period.endDate));
  const perType = new Map<PeriodType, number>();
  const limited = unique.filter((entry) => {
    const used = perType.get(entry.period.type) ?? 0;
    if (used >= request.limit) return false;
    perType.set(entry.period.type, used + 1);
    return true;
  });

  if (limited.length === 0)
    return { ok: false, code: 'NOT_FOUND', message: 'no period of the requested types' };
  return { ok: true, statements: { periods: limited } };
}
