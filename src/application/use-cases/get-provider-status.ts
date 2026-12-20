import type { Clock } from '@/application/ports/clock';
import type { ProviderStatusRepository } from '@/application/ports/repositories';

/**
 * Egy szolgáltató beállítottsága (a kulcs ÉRTÉKE soha nem kerül ide, csak a megléte):
 * configured – kulcs / User-Agent megadva · missing_key – kötelező kulcs hiányzik (a láncban kimarad) ·
 * optional_missing – opcionális kulcs hiányzik (alacsonyabb limittel működik) · not_required – nem kell kulcs.
 */
export type ProviderConfiguration =
  'configured' | 'missing_key' | 'optional_missing' | 'not_required';

export interface ProviderStatusView {
  readonly id: string;
  readonly name: string;
  readonly configuration: ProviderConfiguration;
  readonly isEnabled: boolean;
  readonly dailyLimit: number | null;
  readonly perMinuteLimit: number | null;
  /** A mai (UTC) napi kvótaablakban felhasznált egységek; ha nincs napi keret, akkor is számolódik. */
  readonly usedToday: number;
  /** A napi keret ≥ 80%-a elfogyott (a felület figyelmeztet). */
  readonly nearDailyLimit: boolean;
  readonly lastSuccessAt: string | null;
  readonly lastError: {
    readonly at: string;
    readonly code: string | null;
    readonly httpStatus: number | null;
  } | null;
}

export interface ProviderStatusSummary {
  readonly providers: readonly ProviderStatusView[];
  /** A kvótaablak kezdete (UTC éjfél, ISO). */
  readonly dayStart: string;
}

const NEAR_LIMIT_RATIO = 0.8;

/**
 * Az „Adatforrások” kártya adatai (T-06-15): szolgáltatónként beállítottság, napi kvótafelhasználás a kerethez
 * képest, utolsó sikeres lekérés és utolsó hiba. Csak olvas; a hibák technikai részletei (üzenet) nem jönnek ki.
 */
export function makeGetProviderStatus(deps: {
  readonly repository: ProviderStatusRepository;
  readonly configuration: Readonly<Record<string, ProviderConfiguration>>;
  readonly clock: Clock;
}) {
  return {
    async execute(): Promise<ProviderStatusSummary> {
      const dayStart = `${deps.clock.now().toISOString().slice(0, 10)}T00:00:00.000Z`;
      const [providers, usage, events] = await Promise.all([
        deps.repository.listProviders(),
        deps.repository.getDailyUsage(dayStart),
        deps.repository.getLastEvents(),
      ]);
      return {
        dayStart,
        providers: providers.map((provider) => {
          const usedToday = usage[provider.id] ?? 0;
          const last = events[provider.id];
          const configuration =
            deps.configuration[provider.id] ??
            (provider.requiresApiKey ? 'missing_key' : 'not_required');
          return {
            id: provider.id,
            name: provider.name,
            configuration,
            isEnabled: provider.isEnabled,
            dailyLimit: provider.dailyLimit,
            perMinuteLimit: provider.perMinuteLimit,
            usedToday,
            nearDailyLimit:
              provider.dailyLimit !== null && usedToday >= provider.dailyLimit * NEAR_LIMIT_RATIO,
            lastSuccessAt: last?.lastSuccess?.requestedAt ?? null,
            lastError: last?.lastError
              ? {
                  at: last.lastError.requestedAt,
                  code: last.lastError.errorCode,
                  httpStatus: last.lastError.httpStatus,
                }
              : null,
          };
        }),
      };
    },
  };
}

export type GetProviderStatus = ReturnType<typeof makeGetProviderStatus>;
