import type {
  ProviderConfiguration,
  ProviderStatusSummary,
} from '@/application/use-cases/get-provider-status';
import { MissingValue } from '@/components/data-display/missing-value';
import { DemoBadge } from '@/components/feedback/demo-badge';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatDateTime } from '@/lib/format';

const CONFIGURATION_LABELS: Readonly<Record<ProviderConfiguration, string>> = {
  configured: 'Beállítva',
  missing_key: 'Nincs kulcs – kimarad',
  optional_missing: 'Kulcs nélkül (alacsonyabb limit)',
  not_required: 'Kulcs nem kell',
};

/** A naplózott hibakódok magyarul (a technikai üzenet nem jelenik meg). */
const ERROR_LABELS: Readonly<Record<string, string>> = {
  RATE_LIMITED: 'Túl sűrű kérés vagy kvótaüzenet',
  QUOTA_EXHAUSTED: 'A keret kimerült',
  NOT_FOUND: 'Nincs adat',
  TIMEOUT: 'Időtúllépés',
  UPSTREAM_ERROR: 'Szolgáltatói hiba',
  INVALID_RESPONSE: 'Érvénytelen válasz',
  UNSUPPORTED: 'Nem támogatott kérés',
};

function usageText(used: number, dailyLimit: number | null): string {
  return dailyLimit === null ? `${used} (nincs napi keret)` : `${used} / ${dailyLimit}`;
}

/**
 * Az „Adatforrások” táblázat (T-06-15): beállítottság, napi kvóta, utolsó sikeres lekérés, utolsó hiba.
 * A szín mellett mindig szöveg is jelzi az állapotot (a szín nem az egyetlen jelentéshordozó – NFR-08).
 */
export function ProviderStatusTable({
  summary,
  fixtureMode,
}: {
  summary: ProviderStatusSummary;
  fixtureMode: boolean;
}) {
  return (
    <div className="space-y-3">
      {fixtureMode ? (
        <div className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
          <DemoBadge kind="MOCK" />
          Fixture mód: a szolgáltatói adat rögzített tesztválaszokból jön; kvóta és napló nem
          íródik.
        </div>
      ) : null}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Szolgáltató</TableHead>
            <TableHead>Beállítás</TableHead>
            <TableHead className="text-right">Ma felhasználva</TableHead>
            <TableHead>Utolsó sikeres lekérés</TableHead>
            <TableHead>Utolsó hiba</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {summary.providers.map((provider) => (
            <TableRow
              key={provider.id}
              data-testid="provider-status-row"
              data-provider={provider.id}
            >
              <TableCell className="font-medium">
                {provider.name}
                {!provider.isEnabled ? (
                  <Badge className="ml-2" variant="outline">
                    kikapcsolva
                  </Badge>
                ) : null}
              </TableCell>
              <TableCell>
                <span
                  className={
                    provider.configuration === 'missing_key' ? 'text-status-warning' : undefined
                  }
                >
                  {CONFIGURATION_LABELS[provider.configuration]}
                </span>
              </TableCell>
              <TableCell className="text-right tabular-nums">
                <span className={provider.nearDailyLimit ? 'font-semibold text-loss' : undefined}>
                  {usageText(provider.usedToday, provider.dailyLimit)}
                </span>
                {provider.nearDailyLimit ? (
                  <span className="block text-xs text-loss">közel a napi kerethez</span>
                ) : null}
                {provider.perMinuteLimit !== null ? (
                  <span className="block text-xs text-ink-muted">
                    legfeljebb {provider.perMinuteLimit}/perc
                  </span>
                ) : null}
              </TableCell>
              <TableCell>
                {provider.lastSuccessAt ? (
                  formatDateTime(provider.lastSuccessAt)
                ) : (
                  <MissingValue reason="Még nem volt" />
                )}
              </TableCell>
              <TableCell>
                {provider.lastError ? (
                  <span>
                    {ERROR_LABELS[provider.lastError.code ?? ''] ?? 'Hiba'}
                    {provider.lastError.httpStatus !== null
                      ? ` (HTTP ${provider.lastError.httpStatus})`
                      : ''}
                    <span className="block text-xs text-ink-muted">
                      {formatDateTime(provider.lastError.at)}
                    </span>
                  </span>
                ) : (
                  <MissingValue reason="Nincs" />
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="text-xs text-ink-muted">
        A napi keret UTC éjféltől számít ({formatDateTime(summary.dayStart)}). A kulcsok értéke soha
        nem jelenik meg, csak a megléte.
      </p>
    </div>
  );
}
