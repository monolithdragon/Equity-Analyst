import { describe, expect, it } from 'vitest';
import { isValidIsin } from './isin';

describe('isValidIsin', () => {
  it.each([
    'US0378331005', // Apple
    'DE0007164600', // SAP
    'IE00BK5BQT80', // Vanguard FTSE All-World (VWCE)
    'HU0000061726', // OTP Bank
    'IE00B5BMR087', // iShares Core S&P 500 (CSPX)
    'JP3633400001', // Toyota
    'IE00B4L5Y983', // iShares Core MSCI World (IWDA)
  ])('érvényes: %s', (isin) => {
    expect(isValidIsin(isin)).toBe(true);
  });

  it.each([
    ['US0378331006', 'rossz ellenőrző számjegy'],
    ['DE0007164601', 'rossz ellenőrző számjegy'],
    ['us0378331005', 'kisbetű'],
    ['US037833100', 'túl rövid'],
    ['US03783310055', 'túl hosszú'],
    ['1S0378331005', 'nem betűs országkód'],
    ['US037833100X', 'az utolsó karakter nem számjegy'],
    ['AAPL', 'ticker'],
    ['', 'üres'],
  ])('érvénytelen: %s (%s)', (value) => {
    expect(isValidIsin(value)).toBe(false);
  });
});
