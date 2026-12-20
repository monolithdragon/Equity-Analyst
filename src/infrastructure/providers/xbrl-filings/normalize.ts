import type { NormalizedStatementPeriod } from '@/application/ports/financial-statements-provider';
import { type CurrencyCode, currencyCode } from '@/domain/shared/currency';
import { type Dec, dec } from '@/domain/shared/decimal';
import { createPeriod, type IsoDate, isIsoDate, type Period } from '@/domain/shared/period';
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
import { filingJsonUrl } from './client';
import type { Filing, XbrlJson } from './schemas';
import { XbrlFactSchema } from './schemas';

const IFRS_PREFIX = 'ifrs-full:';
/** Csak a dimenzió (tengely, nyelv) nélküli tény a kimutatás fő sora. */
const PLAIN_DIMENSIONS = new Set(['concept', 'entity', 'period', 'unit']);
const DAY_MS = 86_400_000;

// ---------------------------------------------------------------------------------------------
// Bejelentés-választás
// ---------------------------------------------------------------------------------------------

const isEnglish = (filing: Filing) => /-en\.json$/i.test(filing.attributes.json_url ?? '');
const errorCount = (filing: Filing) => filing.attributes.error_count ?? Number.POSITIVE_INFINITY;
const publishedAt = (filing: Filing) =>
  filing.attributes.published ?? filing.attributes.date_added ?? '';

/**
 * Fordulónaponként egy feldolgozható bejelentés (van `json_url`), a legújabb fordulónappal kezdve.
 * Sorrend egy fordulónapon belül: kevesebb validálási hiba → angol nyelvű → legutóbb közzétett.
 */
export function selectFilings(filings: readonly Filing[]): Filing[] {
  const best = new Map<string, Filing>();
  for (const filing of filings) {
    const { json_url: jsonUrl, period_end: periodEnd } = filing.attributes;
    if (!jsonUrl || !filingJsonUrl(jsonUrl) || !isIsoDate(periodEnd)) continue;
    const current = best.get(periodEnd);
    if (!current || compareFilings(filing, current) < 0) best.set(periodEnd, filing);
  }
  return [...best.values()].sort((a, b) =>
    b.attributes.period_end.localeCompare(a.attributes.period_end),
  );
}

function compareFilings(a: Filing, b: Filing): number {
  return (
    errorCount(a) - errorCount(b) ||
    Number(isEnglish(b)) - Number(isEnglish(a)) ||
    publishedAt(b).localeCompare(publishedAt(a))
  );
}

/** A bejelentés közzétételi napja (`published`, ennek hiányában `date_added`), ISO-dátumként. */
export function filingDate(filing: Filing): IsoDate | null {
  const date = publishedAt(filing).slice(0, 10);
  return isIsoDate(date) ? date : null;
}

// ---------------------------------------------------------------------------------------------
// Egy xBRL-JSON jelentés kinyerése
// ---------------------------------------------------------------------------------------------

function previousDay(date: IsoDate): IsoDate {
  return new Date(Date.parse(`${date}T00:00:00Z`) - DAY_MS).toISOString().slice(0, 10);
}

const DATE_TIME = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2}:\d{2}))?$/;

/** Záró időpont → zárónap. Az xBRL-JSON-ban az éjfél (`T00:00:00`) KIZÁRÓ: a `2026-01-01T00:00:00` = 2025-12-31 vége. */
function endDateOf(text: string): IsoDate | null {
  const match = DATE_TIME.exec(text);
  if (!match || !isIsoDate(match[1])) return null;
  return match[2] === '00:00:00' ? previousDay(match[1]) : match[1];
}

function startDateOf(text: string): IsoDate | null {
  const match = DATE_TIME.exec(text);
  if (!match || !isIsoDate(match[1]) || (match[2] !== undefined && match[2] !== '00:00:00'))
    return null;
  return match[1];
}

/** `"2025-01-01T00:00:00/2026-01-01T00:00:00"` → 2025-01-01 … 2025-12-31; `"2026-01-01T00:00:00"` → instant 2025-12-31. */
export function parseXbrlPeriod(text: string): { start: IsoDate | null; end: IsoDate } | null {
  const parts = text.split('/');
  if (parts.length === 1) {
    const end = endDateOf(parts[0]);
    return end ? { start: null, end } : null;
  }
  if (parts.length !== 2) return null;
  const start = startDateOf(parts[0]);
  const end = endDateOf(parts[1]);
  if (!start || !end || start > end) return null;
  return { start, end };
}

/** `iso4217:HUF` → pénz · `iso4217:HUF/xbrli:shares` → részvényenkénti · `xbrli:shares` → darab. */
function parseUnit(unit: string | undefined): { kind: ValueKind; currency: string | null } | null {
  if (unit === 'xbrli:shares') return { kind: 'shares', currency: null };
  const money = /^iso4217:([A-Z]{3})$/.exec(unit ?? '');
  if (money) return { kind: 'money', currency: money[1] };
  const perShare = /^iso4217:([A-Z]{3})\/xbrli:shares$/.exec(unit ?? '');
  if (perShare) return { kind: 'perShare', currency: perShare[1] };
  return null;
}

interface PlainFact {
  readonly tag: string;
  readonly kind: ValueKind;
  readonly currency: string | null;
  readonly start: IsoDate | null;
  readonly end: IsoDate;
  /** Kanonikus decimális szöveg (a `.0` nélkül), az ellentmondás felismeréséhez. */
  readonly value: string;
}

const MAPPED_TAGS = new Set(LINE_MAPPINGS.flatMap((mapping) => mapping.ifrs));

function plainFacts(json: XbrlJson): PlainFact[] {
  const result: PlainFact[] = [];
  for (const raw of Object.values(json.facts)) {
    const parsed = XbrlFactSchema.safeParse(raw);
    if (!parsed.success) continue;
    const { dimensions, value } = parsed.data;
    if (Object.keys(dimensions).some((key) => !PLAIN_DIMENSIONS.has(key))) continue;
    if (!dimensions.concept.startsWith(IFRS_PREFIX)) continue;
    const tag = dimensions.concept.slice(IFRS_PREFIX.length);
    if (!MAPPED_TAGS.has(tag)) continue;
    const unit = parseUnit(dimensions.unit);
    const period = parseXbrlPeriod(dimensions.period);
    const text = toDecimalInput(value);
    if (!unit || !period || text === null) continue;
    result.push({ tag, ...unit, ...period, value: dec(text).toFixed() });
  }
  return result;
}

export interface ExtractedLine {
  readonly value: Dec;
  readonly tag: string;
}

export interface ExtractedPeriod {
  readonly start: IsoDate;
  readonly end: IsoDate;
  readonly lines: ReadonlyMap<string, ExtractedLine>;
}

export interface FilingExtract {
  readonly currency: CurrencyCode;
  /** Zárónap → éves időszak (csak a horgonyzó sorral rendelkezők). */
  readonly periods: ReadonlyMap<IsoDate, ExtractedPeriod>;
}

const periodKey = (start: IsoDate | null, end: IsoDate) => `${start ?? ''}|${end}`;
const factKey = (
  tag: string,
  kind: ValueKind,
  currency: string | null,
  start: IsoDate | null,
  end: IsoDate,
) => `${tag}|${kind}|${currency ?? ''}|${periodKey(start, end)}`;

function reportingCurrency(facts: readonly PlainFact[]): string | null {
  const counts = new Map<string, number>();
  for (const fact of facts) {
    if (fact.kind === 'money' && fact.currency)
      counts.set(fact.currency, (counts.get(fact.currency) ?? 0) + 1);
  }
  return (
    [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null
  );
}

function lineValue(
  index: ReadonlyMap<string, ReadonlySet<string>>,
  mapping: LineMapping,
  currency: string,
  start: IsoDate,
  end: IsoDate,
): ExtractedLine | null {
  const unitCurrency = mapping.valueKind === 'shares' ? null : currency;
  for (const tag of mapping.ifrs) {
    const values = index.get(
      factKey(
        tag,
        mapping.valueKind,
        unitCurrency,
        mapping.factKind === 'duration' ? start : null,
        end,
      ),
    );
    if (!values || values.size === 0) continue;
    // Egy jelentésen belüli ellentmondás: inkább nincs adat, mint rossz adat.
    if (values.size > 1) return null;
    const value = dec([...values][0]);
    return { tag, value: OUTFLOW_LINES.has(mapping.line) ? value.abs() : value };
  }
  return null;
}

/**
 * Egy ESEF-jelentés (xBRL-JSON) → éves időszakok a megfeleltetett sorokkal. Csak a dimenzió nélküli
 * `ifrs-full` tények; a beszámolási pénznem a leggyakoribb pénzegység. A jelentés jellemzően a tárgyévet
 * és az összehasonlító előző évet tartalmazza. Félév/negyedév nem jön innen (az ESEF éves).
 */
export function extractFiling(json: XbrlJson): FilingExtract | null {
  const facts = plainFacts(json);
  const currencyText = reportingCurrency(facts);
  if (!currencyText) return null;

  const index = new Map<string, Set<string>>();
  for (const fact of facts) {
    const key = factKey(fact.tag, fact.kind, fact.currency, fact.start, fact.end);
    const values = index.get(key);
    if (values) values.add(fact.value);
    else index.set(key, new Set([fact.value]));
  }

  const anchorTags = new Set(
    LINE_MAPPINGS.filter((mapping) => ANCHOR_LINES.includes(mapping.line)).flatMap(
      (mapping) => mapping.ifrs,
    ),
  );
  const annual = new Map<IsoDate, { start: IsoDate; end: IsoDate }>();
  for (const fact of facts) {
    if (!anchorTags.has(fact.tag) || fact.currency !== currencyText || !fact.start) continue;
    if (classifyDuration(fact.start, fact.end) === 'FY')
      annual.set(fact.end, { start: fact.start, end: fact.end });
  }

  const periods = new Map<IsoDate, ExtractedPeriod>();
  for (const { start, end } of annual.values()) {
    const lines = new Map<string, ExtractedLine>();
    for (const mapping of LINE_MAPPINGS) {
      const line = lineValue(index, mapping, currencyText, start, end);
      if (line) lines.set(mapping.line, line);
    }
    if (ANCHOR_LINES.some((line) => lines.has(line))) periods.set(end, { start, end, lines });
  }
  return { currency: currencyCode(currencyText), periods };
}

// ---------------------------------------------------------------------------------------------
// Több jelentés összefésülése
// ---------------------------------------------------------------------------------------------

export interface ExtractWithSource {
  readonly extract: FilingExtract;
  /** Az ESEF-csomag SHA-256-ja (a DB `source_ref`), ennek hiányában az `fxo_id`. */
  readonly sourceRef: string | null;
  readonly filedAt: IsoDate | null;
}

function emptyLines(statement: StatementKind): Record<string, Dec | null> {
  return Object.fromEntries(
    LINE_MAPPINGS.filter((mapping) => mapping.statement === statement).map((mapping) => [
      mapping.line,
      null,
    ]),
  );
}

/**
 * Jelentések (a legújabbtól a régebbiek felé) → normalizált éves időszakok. Időszakonként a legújabb jelentés
 * értéke érvényes; a régebbi csak a hiányzó sort pótolja. Ha egy régebbi jelentés más értéket közölt,
 * `isRestated`. A legújabb jelentés pénznemétől eltérő jelentés kimarad. A zárónap szerint csökkenő első `limit`.
 */
export function mergeFilingExtracts(
  extracts: readonly ExtractWithSource[],
  limit: number,
): NormalizedStatementPeriod[] {
  const newest = extracts[0];
  if (!newest) return [];
  const merged = new Map<
    IsoDate,
    {
      start: IsoDate;
      end: IsoDate;
      lines: Map<string, ExtractedLine>;
      source: ExtractWithSource;
      isRestated: boolean;
    }
  >();

  for (const entry of extracts) {
    if (entry.extract.currency !== newest.extract.currency) continue;
    for (const period of entry.extract.periods.values()) {
      const existing = merged.get(period.end);
      if (!existing) {
        merged.set(period.end, {
          ...period,
          lines: new Map(period.lines),
          source: entry,
          isRestated: false,
        });
        continue;
      }
      for (const [line, extracted] of period.lines) {
        const current = existing.lines.get(line);
        if (!current) existing.lines.set(line, extracted);
        else if (!current.value.equals(extracted.value)) existing.isRestated = true;
      }
    }
  }

  const periods: NormalizedStatementPeriod[] = [];
  for (const entry of merged.values()) {
    let period: Period;
    try {
      period = createPeriod({
        type: 'FY',
        fiscalPeriod: 'FY',
        fiscalYear: fiscalMonthEnd(entry.end).year,
        startDate: entry.start,
        endDate: entry.end,
      });
    } catch {
      continue;
    }
    const lines: Record<StatementKind, Record<string, Dec | null>> = {
      incomeStatement: emptyLines('incomeStatement'),
      balanceSheet: emptyLines('balanceSheet'),
      cashFlow: emptyLines('cashFlow'),
    };
    const lineSources: Record<string, string> = {};
    for (const mapping of LINE_MAPPINGS) {
      const extracted = entry.lines.get(mapping.line);
      if (!extracted) continue;
      lines[mapping.statement][mapping.line] = extracted.value;
      lineSources[mapping.line] = `${IFRS_PREFIX}${extracted.tag}`;
    }
    periods.push({
      period,
      currency: newest.extract.currency,
      accountingStandard: 'IFRS',
      sourceRef: entry.source.sourceRef,
      filedAt: entry.source.filedAt,
      isRestated: entry.isRestated,
      lineSources,
      incomeStatement: lines.incomeStatement,
      balanceSheet: lines.balanceSheet,
      cashFlow: lines.cashFlow,
    });
  }

  return periods.sort((a, b) => b.period.endDate.localeCompare(a.period.endDate)).slice(0, limit);
}
