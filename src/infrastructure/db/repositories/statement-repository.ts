import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import type { NormalizedStatementPeriod } from '@/application/ports/financial-statements-provider';
import type { StatementRepository, StoredStatements } from '@/application/ports/repositories';
import { currencyCode } from '@/domain/shared/currency';
import type { DataQuality } from '@/domain/shared/data-point';
import type { Dec } from '@/domain/shared/decimal';
import { createPeriod, type FiscalPeriod, type PeriodType } from '@/domain/shared/period';
import type { Database } from '@/infrastructure/db/database.types';
import {
  charColumn,
  fromNumeric,
  RepositoryError,
  toNumericOrNull,
} from '@/infrastructure/db/numeric';
import {
  LINE_MAPPINGS,
  type StatementKind,
} from '@/infrastructure/providers/shared/xbrl-line-mapping';

/** Kimutatás → tábla. A sorok (oszlopok) a közös `xbrl-line-mapping.ts`-ből jönnek – egy forrás. */
export const STATEMENT_TABLES = {
  incomeStatement: 'income_statements',
  balanceSheet: 'balance_sheets',
  cashFlow: 'cash_flow_statements',
} as const satisfies Record<StatementKind, keyof Database['public']['Tables']>;

const STATEMENTS = Object.keys(STATEMENT_TABLES) as StatementKind[];

export function statementLines(statement: StatementKind): string[] {
  return LINE_MAPPINGS.filter((mapping) => mapping.statement === statement).map(
    (mapping) => mapping.line,
  );
}

const COMMON_COLUMNS =
  'period_type, fiscal_year, fiscal_period, period_start, period_end, currency, accounting_standard, provider_id, source_ref, filed_at, fetched_at, data_quality, is_restated, line_sources';

/** Az olvasott sor: közös oszlopok + a kimutatás sorai szövegként (`::text`). */
const StoredRowSchema = z
  .object({
    period_type: z.enum(['FY', 'H', 'Q', 'TTM']),
    fiscal_year: z.number().int(),
    fiscal_period: z.string(),
    period_start: z.string().nullable(),
    period_end: z.string(),
    currency: z.string(),
    accounting_standard: z.enum(['US_GAAP', 'IFRS', 'OTHER', 'UNKNOWN']),
    provider_id: z.string(),
    source_ref: z.string().nullable(),
    filed_at: z.string().nullable(),
    fetched_at: z.string(),
    data_quality: z.enum(['A', 'B', 'C', 'D']),
    is_restated: z.boolean(),
    line_sources: z.record(z.string(), z.string()),
  })
  .catchall(z.string().nullable());

type StoredRow = z.infer<typeof StoredRowSchema>;

function emptyStatement(statement: StatementKind): Record<string, Dec | null> {
  return Object.fromEntries(statementLines(statement).map((line) => [line, null]));
}

/** `income_statements`, `balance_sheets`, `cash_flow_statements` (megosztott piaci adat; secret kulcsos kliens). */
export function createStatementRepository(client: SupabaseClient<Database>): StatementRepository {
  return {
    async upsert(instrumentId, statements, provenance) {
      for (const statement of STATEMENTS) {
        const lines = statementLines(statement);
        const rows = statements.periods
          .filter((period) => period.period.fiscalYear !== null)
          .map((period) => {
            const values = period[statement];
            const filled = lines.filter((line) => values[line] != null);
            if (filled.length === 0) return null;
            return {
              instrument_id: instrumentId,
              period_type: period.period.type,
              fiscal_year: period.period.fiscalYear as number,
              fiscal_period: period.period.fiscalPeriod,
              period_start: period.period.startDate,
              period_end: period.period.endDate,
              currency: period.currency,
              accounting_standard: period.accountingStandard,
              provider_id: provenance.providerId,
              source_ref: period.sourceRef,
              filed_at: period.filedAt,
              fetched_at: provenance.fetchedAt,
              data_quality: provenance.quality,
              is_restated: period.isRestated,
              line_sources: Object.fromEntries(
                filled.flatMap((line) =>
                  period.lineSources[line] ? [[line, period.lineSources[line]]] : [],
                ),
              ),
              ...Object.fromEntries(lines.map((line) => [line, toNumericOrNull(values[line])])),
            };
          })
          .filter((row) => row !== null);
        if (rows.length === 0) continue;
        const { error } = await client
          .from(STATEMENT_TABLES[statement])
          // A sorok oszlopai a közös sorlistából épülnek (dinamikus kulcsok); az integrációs teszt ellenőrzi, hogy mind létezik.
          .upsert(rows as never, {
            onConflict: 'instrument_id,period_type,period_end,provider_id',
          });
        if (error) throw new RepositoryError(`${STATEMENT_TABLES[statement]}.upsert`);
      }
    },

    async get(instrumentId, periodType: PeriodType, limit) {
      // Kimutatásonként: forrás + zárónap → sor.
      const byStatement = new Map<StatementKind, StoredRow[]>();
      for (const statement of STATEMENTS) {
        const columns = statementLines(statement).map((line) => `${line}::text`);
        const { data, error } = await client
          .from(STATEMENT_TABLES[statement])
          .select([COMMON_COLUMNS, ...columns].join(', '))
          .eq('instrument_id', instrumentId)
          .eq('period_type', periodType)
          .order('period_end', { ascending: false });
        if (error) throw new RepositoryError(`${STATEMENT_TABLES[statement]}.get`);
        const parsed = z.array(StoredRowSchema).safeParse(data);
        if (!parsed.success) throw new RepositoryError(`${STATEMENT_TABLES[statement]}.get.parse`);
        byStatement.set(statement, parsed.data);
      }

      const merged = new Map<
        string,
        { row: StoredRow; rows: Partial<Record<StatementKind, StoredRow>> }
      >();
      for (const statement of STATEMENTS) {
        for (const row of byStatement.get(statement) ?? []) {
          const key = `${row.provider_id}|${row.period_end}`;
          const entry = merged.get(key) ?? { row, rows: {} };
          entry.rows[statement] = row;
          merged.set(key, entry);
        }
      }

      const byProvider = new Map<
        string,
        { quality: DataQuality; fetchedAt: string; periods: NormalizedStatementPeriod[] }
      >();
      for (const { row, rows } of merged.values()) {
        const lines: Record<StatementKind, Record<string, Dec | null>> = {
          incomeStatement: emptyStatement('incomeStatement'),
          balanceSheet: emptyStatement('balanceSheet'),
          cashFlow: emptyStatement('cashFlow'),
        };
        const lineSources: Record<string, string> = {};
        let isRestated = false;
        let fetchedAt = row.fetched_at;
        for (const statement of STATEMENTS) {
          const source = rows[statement];
          if (!source) continue;
          for (const line of statementLines(statement))
            lines[statement][line] = fromNumeric(source[line] as string | null);
          Object.assign(lineSources, source.line_sources);
          isRestated ||= source.is_restated;
          if (source.fetched_at > fetchedAt) fetchedAt = source.fetched_at;
        }
        const period = createPeriod({
          type: row.period_type,
          fiscalPeriod: row.fiscal_period as FiscalPeriod,
          fiscalYear: row.fiscal_year,
          startDate: row.period_start,
          endDate: row.period_end,
        });
        const provider = byProvider.get(row.provider_id) ?? {
          quality: row.data_quality,
          fetchedAt,
          periods: [],
        };
        if (fetchedAt > provider.fetchedAt) provider.fetchedAt = fetchedAt;
        provider.periods.push({
          period,
          currency: currencyCode(charColumn(row.currency)),
          accountingStandard: row.accounting_standard,
          sourceRef: row.source_ref,
          filedAt: row.filed_at,
          isRestated,
          lineSources,
          incomeStatement: lines.incomeStatement,
          balanceSheet: lines.balanceSheet,
          cashFlow: lines.cashFlow,
        });
        byProvider.set(row.provider_id, provider);
      }

      const result: StoredStatements[] = [];
      for (const [providerId, provider] of byProvider) {
        const periods = provider.periods
          .sort((a, b) => b.period.endDate.localeCompare(a.period.endDate))
          .slice(0, limit);
        result.push({
          providerId,
          quality: provider.quality,
          fetchedAt: new Date(provider.fetchedAt).toISOString(),
          statements: { periods },
        });
      }
      return result.sort(
        (a, b) => a.quality.localeCompare(b.quality) || a.providerId.localeCompare(b.providerId),
      );
    },

    async getLatestFetchedAt(instrumentId) {
      let latest: string | null = null;
      for (const statement of STATEMENTS) {
        const { data, error } = await client
          .from(STATEMENT_TABLES[statement])
          .select('fetched_at')
          .eq('instrument_id', instrumentId)
          .order('fetched_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (error) throw new RepositoryError(`${STATEMENT_TABLES[statement]}.latestFetchedAt`);
        if (data && (latest === null || data.fetched_at > latest)) latest = data.fetched_at;
      }
      return latest === null ? null : new Date(latest).toISOString();
    },
  };
}
