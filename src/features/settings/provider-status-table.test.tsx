import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ProviderStatusSummary } from '@/application/use-cases/get-provider-status';
import { ProviderStatusTable } from './provider-status-table';

const SUMMARY: ProviderStatusSummary = {
  dayStart: '2026-12-20T00:00:00.000Z',
  providers: [
    {
      id: 'alpha_vantage',
      name: 'Alpha Vantage',
      configuration: 'configured',
      isEnabled: true,
      dailyLimit: 25,
      perMinuteLimit: 5,
      usedToday: 21,
      nearDailyLimit: true,
      lastSuccessAt: '2026-12-20T09:00:00.000Z',
      lastError: { at: '2026-12-20T09:30:00.000Z', code: 'RATE_LIMITED', httpStatus: 200 },
    },
    {
      id: 'fmp',
      name: 'Financial Modeling Prep',
      configuration: 'missing_key',
      isEnabled: false,
      dailyLimit: 250,
      perMinuteLimit: null,
      usedToday: 0,
      nearDailyLimit: false,
      lastSuccessAt: null,
      lastError: null,
    },
    {
      id: 'frankfurter',
      name: 'Frankfurter (ECB / MNB)',
      configuration: 'not_required',
      isEnabled: true,
      dailyLimit: null,
      perMinuteLimit: 30,
      usedToday: 3,
      nearDailyLimit: false,
      lastSuccessAt: null,
      lastError: { at: '2026-12-19T08:00:00.000Z', code: null, httpStatus: null },
    },
  ],
};

const row = (provider: string) =>
  within(
    screen
      .getAllByTestId('provider-status-row')
      .find((element) => element.dataset.provider === provider) as HTMLElement,
  );

describe('ProviderStatusTable', () => {
  it('beállítottság, napi kvóta (szöveggel is), percenkénti korlát, utolsó siker és hiba magyarul', () => {
    render(<ProviderStatusTable summary={SUMMARY} fixtureMode={false} />);

    const av = row('alpha_vantage');
    expect(av.getByText('Beállítva')).toBeInTheDocument();
    expect(av.getByText('21 / 25')).toBeInTheDocument();
    expect(av.getByText('közel a napi kerethez')).toBeInTheDocument();
    expect(av.getByText('legfeljebb 5/perc')).toBeInTheDocument();
    expect(av.getByText(/Túl sűrű kérés vagy kvótaüzenet \(HTTP 200\)/)).toBeInTheDocument();

    const fmp = row('fmp');
    expect(fmp.getByText('Nincs kulcs – kimarad')).toBeInTheDocument();
    expect(fmp.getByText('kikapcsolva')).toBeInTheDocument();
    expect(fmp.getByText('0 / 250')).toBeInTheDocument();
    expect(fmp.getByText('Még nem volt')).toBeInTheDocument();
    expect(fmp.getByText('Nincs')).toBeInTheDocument();

    const frankfurter = row('frankfurter');
    expect(frankfurter.getByText('Kulcs nem kell')).toBeInTheDocument();
    expect(frankfurter.getByText('3 (nincs napi keret)')).toBeInTheDocument();
    expect(frankfurter.getByText('Hiba')).toBeInTheDocument();
    expect(screen.queryByText(/Fixture mód/)).not.toBeInTheDocument();
  });

  it('fixture módban MOCK jelölés és magyarázat', () => {
    render(<ProviderStatusTable summary={SUMMARY} fixtureMode />);
    expect(
      screen.getByText(/Fixture mód: a szolgáltatói adat rögzített tesztválaszokból jön/),
    ).toBeInTheDocument();
    expect(screen.getByTestId('demo-badge')).toHaveAttribute('data-kind', 'MOCK');
  });
});
