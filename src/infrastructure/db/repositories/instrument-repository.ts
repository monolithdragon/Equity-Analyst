import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  IdentifierType,
  InstrumentIdentifier,
  InstrumentRepository,
} from '@/application/ports/repositories';
import type { Database } from '@/infrastructure/db/database.types';
import { charColumn, RepositoryError } from '@/infrastructure/db/numeric';

/** `instruments` + `instrument_identifiers` (megosztott piaci adat; secret kulcsos kliens). */
export function createInstrumentRepository(client: SupabaseClient<Database>): InstrumentRepository {
  return {
    async findById(instrumentId) {
      const { data, error } = await client
        .from('instruments')
        .select('id, instrument_type, name, country_code, instrument_identifiers(id_type, value)')
        .eq('id', instrumentId)
        .maybeSingle();
      if (error) throw new RepositoryError('instruments.findById');
      if (!data) return null;
      return {
        id: data.id,
        instrumentType: data.instrument_type,
        name: data.name,
        countryCode: data.country_code ? charColumn(data.country_code) : null,
        identifiers: data.instrument_identifiers.map((identifier) => ({
          idType: identifier.id_type as IdentifierType,
          value: identifier.value,
        })),
      };
    },

    async findIdByIdentifier(identifier: InstrumentIdentifier) {
      const { data, error } = await client
        .from('instrument_identifiers')
        .select('instrument_id')
        .eq('id_type', identifier.idType)
        .eq('value', identifier.value)
        .maybeSingle();
      if (error) throw new RepositoryError('instrument_identifiers.findIdByIdentifier');
      return data?.instrument_id ?? null;
    },

    async create(instrument) {
      const { data, error } = await client
        .from('instruments')
        .insert({
          instrument_type: instrument.instrumentType,
          name: instrument.name,
          country_code: instrument.countryCode,
          provider_id: instrument.providerId,
          fetched_at: instrument.fetchedAt,
          data_quality: instrument.quality,
        })
        .select('id')
        .single();
      if (error || !data) throw new RepositoryError('instruments.create');
      return data.id;
    },

    async addIdentifiers(instrumentId, identifiers) {
      if (identifiers.length === 0) return;
      const { error } = await client.from('instrument_identifiers').upsert(
        identifiers.map((identifier) => ({
          instrument_id: instrumentId,
          id_type: identifier.idType,
          value: identifier.value,
        })),
        // A (id_type, value) egyedi: a már létező azonosító – akár másik instrumentumé – nem íródik felül.
        { onConflict: 'id_type,value', ignoreDuplicates: true },
      );
      if (error) throw new RepositoryError('instrument_identifiers.addIdentifiers');
    },
  };
}
