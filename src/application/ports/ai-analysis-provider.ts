import type { ProviderId } from '@/domain/shared/data-point';
import type { ProviderResult } from './provider-result';

/** Az AI-nak átadott bemeneti pillanatkép (docs/08_AI_ANALYSIS.md). A szerkezete a Phase 10-ben véglegesül. */
export interface AiAnalysisInput {
  readonly analysisType: 'stock' | 'etf' | 'portfolio';
  readonly promptVersion: string;
  /** A determinisztikus motor által már kiszámolt, szövegesített adatok. */
  readonly snapshot: Readonly<Record<string, unknown>>;
}

export interface AiAnalysisProvider {
  readonly id: ProviderId;
  /** Nyers kimenet: a use case validálja Zod-sémával, és szükség esetén szabályalapú tartalékra vált. */
  analyze(input: AiAnalysisInput, signal?: AbortSignal): Promise<ProviderResult<unknown>>;
}
