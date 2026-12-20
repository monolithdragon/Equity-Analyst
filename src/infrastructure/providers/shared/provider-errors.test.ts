import { describe, expect, it } from 'vitest';
import { providerError, providerErrorFromFetch } from './provider-errors';

describe('providerErrorFromFetch', () => {
  it.each([
    ['TIMEOUT', 'TIMEOUT'],
    ['RATE_LIMITED', 'RATE_LIMITED'],
    ['NOT_FOUND', 'NOT_FOUND'],
    ['UPSTREAM_ERROR', 'UPSTREAM_ERROR'],
    ['NETWORK_ERROR', 'UPSTREAM_ERROR'],
    ['INVALID_RESPONSE', 'INVALID_RESPONSE'],
    ['ABORTED', 'UPSTREAM_ERROR'],
  ] as const)('%s → %s', (fetchError, expected) => {
    expect(providerErrorFromFetch('frankfurter', fetchError).code).toBe(expected);
  });

  it('a HTTP-státuszt csak akkor rögzíti, ha van', () => {
    expect(providerErrorFromFetch('fmp', 'RATE_LIMITED', 429)).toEqual({
      providerId: 'fmp',
      code: 'RATE_LIMITED',
      message: 'http RATE_LIMITED',
      httpStatus: 429,
    });
    expect(providerErrorFromFetch('fmp', 'TIMEOUT')).not.toHaveProperty('httpStatus');
  });

  it('providerError', () => {
    expect(providerError('frankfurter', 'UNSUPPORTED', 'subunit', 422)).toEqual({
      providerId: 'frankfurter',
      code: 'UNSUPPORTED',
      message: 'subunit',
      httpStatus: 422,
    });
  });
});
