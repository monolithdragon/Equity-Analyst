import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import type { Database } from '@/infrastructure/db/database.types';
import {
  ExchangeCodeLoadError,
  groupExchangeCodes,
  loadExchangeCodeMaps,
} from './exchange-code-repository';

describe('exchange-code-repository', () => {
  it('groupExchangeCodes: szolgáltatónként csoportosít, a MIC-et levágja, az ismeretlent kihagyja', () => {
    const maps = groupExchangeCodes([
      { provider_id: 'openfigi', provider_code: 'GY', mic: 'XETR' },
      { provider_id: 'openfigi', provider_code: 'HB', mic: 'XBUD' },
      { provider_id: 'alpha_vantage', provider_code: 'DEX', mic: 'XETR ' },
      { provider_id: 'yahoo', provider_code: 'DE', mic: 'XETR' },
    ]);
    expect(maps.get('openfigi')?.get('HB')).toBe('XBUD');
    expect(maps.get('alpha_vantage')?.get('DEX')).toBe('XETR');
    expect([...maps.keys()]).toEqual(['openfigi', 'alpha_vantage']);
  });

  it('loadExchangeCodeMaps: a provider_exchange_codes táblát olvassa', async () => {
    const select = vi.fn(async () => ({
      data: [{ provider_id: 'openfigi', provider_code: 'LN', mic: 'XLON' }],
      error: null,
    }));
    const from = vi.fn(() => ({ select }));
    const maps = await loadExchangeCodeMaps({ from } as unknown as SupabaseClient<Database>);
    expect(from).toHaveBeenCalledWith('provider_exchange_codes');
    expect(select).toHaveBeenCalledWith('provider_id, provider_code, mic');
    expect(maps.get('openfigi')?.get('LN')).toBe('XLON');
  });

  it('olvasási hibánál ExchangeCodeLoadError', async () => {
    const select = vi.fn(async () => ({ data: null, error: { message: 'x' } }));
    const client = { from: () => ({ select }) } as unknown as SupabaseClient<Database>;
    await expect(loadExchangeCodeMaps(client)).rejects.toBeInstanceOf(ExchangeCodeLoadError);
  });
});
