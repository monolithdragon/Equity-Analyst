import { z } from 'zod';
import { ValidationError } from '@/application/errors';
import type { DataSources } from '@/application/ports/data-sources';
import type {
  InstrumentIdentifier,
  InstrumentRepository,
  ListingRepository,
} from '@/application/ports/repositories';
import { type CurrencyCode, currencyCode } from '@/domain/shared/currency';
import { isValidIsin } from '@/domain/shared/isin';
import type { Clock } from '@/application/ports/clock';
import type { RefreshInstrumentData, RefreshSummary } from './refresh-instrument-data';

const US_MICS = new Set(['XNYS', 'XNAS', 'ARCX', 'XASE', 'BATS']);
const FIGI = /^BBG[A-Z0-9]{9}$/;

/** A felületről (keresési találatból) érkező bemenet – ismeretlen forrás, ezért Zod-dal validáljuk. */
export const AddInstrumentInputSchema = z.object({
  name: z.string().trim().min(1).max(200),
  symbol: z.string().trim().min(1).max(32),
  exchangeMic: z.string().regex(/^[A-Z0-9]{4}$/),
  tradingCurrency: z.string().regex(/^[A-Z]{3}$/),
  instrumentType: z.enum(['stock', 'etf']),
  isin: z.string().trim().toUpperCase().refine(isValidIsin).nullable().optional(),
  figi: z.string().regex(FIGI).nullable().optional(),
  shareClassFigi: z.string().regex(FIGI).nullable().optional(),
  /** A keresési találat elsődleges forrása (az `instruments.provider_id` provenance-hez). */
  sourceProviderId: z.string().regex(/^[a-z][a-z0-9_]*$/),
});

export type AddInstrumentInput = z.input<typeof AddInstrumentInputSchema>;

export interface AddInstrumentResult {
  readonly instrumentId: string;
  readonly listingId: string;
  /** `false`, ha a jegyzés már létezett (idempotens). */
  readonly created: boolean;
  /** A tárolt instrumentum típusa (újrahasznosított instrumentumnál a tárolt, nem a bemeneti). */
  readonly instrumentType: 'stock' | 'etf';
  readonly refresh: RefreshSummary | null;
}

export interface AddInstrumentDependencies {
  readonly instruments: InstrumentRepository;
  readonly listings: ListingRepository;
  readonly dataSources: DataSources;
  readonly refreshInstrumentData: RefreshInstrumentData;
  readonly clock: Clock;
}

/**
 * Jegyzés hozzáadása (T-06-12): létező jegyzés → ugyanaz (nincs duplikátum); különben az instrumentum ISIN vagy
 * részvényosztály-FIGI alapján újrahasznosítva vagy létrehozva → jegyzés → szolgáltatói szimbólumok → azonosítók
 * (USA-részvény: SEC CIK; nem USA-részvény: LEI) → automatikus adatfrissítés. Az azonosítók és a frissítés hibája
 * nem akadályozza a hozzáadást (a frissítés eredménye a válaszban látszik).
 */
export function makeAddInstrument(deps: AddInstrumentDependencies) {
  async function findExistingInstrument(
    identifiers: readonly InstrumentIdentifier[],
  ): Promise<string | null> {
    for (const identifier of identifiers) {
      const id = await deps.instruments.findIdByIdentifier(identifier);
      if (id) return id;
    }
    return null;
  }

  return {
    async execute(
      rawInput: AddInstrumentInput,
      options: { readonly refresh?: boolean } = {},
    ): Promise<AddInstrumentResult> {
      const parsed = AddInstrumentInputSchema.safeParse(rawInput);
      if (!parsed.success)
        throw new ValidationError('A kiválasztott jegyzés adatai hiányosak vagy érvénytelenek.');
      const input = parsed.data;
      const tradingCurrency: CurrencyCode = currencyCode(input.tradingCurrency);
      const refresh = (listingId: string) =>
        options.refresh === false
          ? Promise.resolve(null)
          : deps.refreshInstrumentData.execute(listingId);

      const existing = await deps.listings.findByExchangeSymbol(input.exchangeMic, input.symbol);
      if (existing) {
        return {
          instrumentId: existing.instrumentId,
          listingId: existing.id,
          created: false,
          instrumentType: existing.instrumentType,
          refresh: await refresh(existing.id),
        };
      }

      const marketIdentifiers: InstrumentIdentifier[] = [
        ...(input.isin ? [{ idType: 'ISIN' as const, value: input.isin }] : []),
        ...(input.shareClassFigi
          ? [{ idType: 'FIGI_SHARE_CLASS' as const, value: input.shareClassFigi }]
          : []),
      ];
      const reusedId = await findExistingInstrument(marketIdentifiers);
      const instrumentType = reusedId
        ? ((await deps.instruments.findById(reusedId))?.instrumentType ?? input.instrumentType)
        : input.instrumentType;
      const instrumentId =
        reusedId ??
        (await deps.instruments.create({
          instrumentType: input.instrumentType,
          name: input.name,
          countryCode: null,
          providerId: input.sourceProviderId,
          fetchedAt: deps.clock.now().toISOString(),
          quality: 'B',
        }));

      const siblings = await deps.listings.findByInstrument(instrumentId);
      let listingId: string;
      try {
        listingId = await deps.listings.upsert({
          instrumentId,
          exchangeMic: input.exchangeMic,
          symbol: input.symbol,
          tradingCurrency,
          figi: input.figi ?? null,
          isPrimary: siblings.length === 0,
        });
      } catch {
        // Az adatbázis idegen kulcsa: a tőzsde vagy a pénznem nincs a támogatott listában.
        throw new ValidationError('Ez a tőzsde vagy pénznem jelenleg nem támogatott.');
      }

      const providerSymbols = await deps.dataSources.deriveProviderSymbols(
        input.exchangeMic,
        input.symbol,
      );
      for (const [providerId, providerSymbol] of Object.entries(providerSymbols)) {
        await deps.listings.upsertProviderSymbol(listingId, providerId, providerSymbol);
      }
      if (input.figi) await deps.listings.upsertProviderSymbol(listingId, 'openfigi', input.figi);

      const identifiers = [...marketIdentifiers];
      if (input.instrumentType === 'stock') {
        if (US_MICS.has(input.exchangeMic)) {
          const company = await deps.dataSources.findCompanyIdentity(input.symbol);
          if (company.ok) identifiers.push({ idType: 'CIK', value: company.data.cik });
        } else {
          const lei = await deps.dataSources.findLei({
            isin: input.isin ?? null,
            name: input.name,
          });
          if (lei.ok) identifiers.push({ idType: 'LEI', value: lei.data });
        }
      }
      await deps.instruments.addIdentifiers(instrumentId, identifiers);

      return {
        instrumentId,
        listingId,
        created: true,
        instrumentType,
        refresh: await refresh(listingId),
      };
    },
  };
}

export type AddInstrument = ReturnType<typeof makeAddInstrument>;
