import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { MetricView } from '@/application/dto/stock-analysis-view-model';
import { FormulaInfo } from './formula-info';

const PE: MetricView = {
  id: 'pe',
  labelHu: 'P/E',
  formula: {
    id: 'S-12',
    nameHu: 'Árfolyam/nyereség',
    abbreviation: 'P/E',
    descriptionHu: 'Hányszoros árat fizet a piac egy egységnyi éves nyereségért.',
    formulaText: 'P/E = Ár / EPS (TTM, hígított)',
  },
  value: '20',
  unit: 'multiple',
  currency: 'USD',
  status: 'derived',
  reasonHu: null,
  reason: null,
  context: null,
  warnings: [{ code: 'ASSUMED_ZERO', messageHu: 'Feltételezett 0.' }],
  inputs: [
    { name: 'price', labelHu: 'Árfolyam', value: '44' },
    { name: 'eps', labelHu: 'EPS (hígított)', value: '2.2' },
    { name: 'other', labelHu: 'Hiányzó tétel', value: null },
  ],
  basisHu: 'FY 2025',
  provenance: {
    providerId: 'sec_edgar',
    sourceRef: '0000320193-26-000105',
    fetchedAt: '2026-12-19T08:00:00.000Z',
    asOf: '2025-12-31',
    quality: 'A',
    delay: 'periodic',
    lineSource: 'us-gaap:EarningsPerShareDiluted',
  },
  fxNotes: [
    {
      inputName: 'eps',
      originalValue: '2',
      originalCurrency: 'EUR',
      convertedCurrency: 'USD',
      rate: '1.1',
      rateDate: '2025-12-31',
      source: 'ECB (Frankfurter)',
    },
  ],
};

function open(metric: MetricView = PE) {
  render(
    <FormulaInfo metric={metric} sourceLabel="SEC EDGAR" qualityLabel="A – hivatalos bejelentés" />,
  );
  fireEvent.click(screen.getByRole('button', { name: `Képlet és forrás: ${metric.labelHu}` }));
  return screen.getByTestId('formula-info');
}

describe('FormulaInfo', () => {
  it('név, azonosító, leírás, képlet; a felhasznált bemenetek a tényleges értékkel; a hiányzó „—”', () => {
    const popover = open();
    expect(popover).toHaveTextContent('Árfolyam/nyereség (P/E)S-12');
    expect(popover).toHaveTextContent('P/E = Ár / EPS (TTM, hígított)');
    expect(popover).toHaveTextContent('Számított érték');
    const inputs = within(popover).getByTestId('formula-inputs');
    expect(inputs).toHaveTextContent('Árfolyam44');
    expect(inputs).toHaveTextContent('EPS (hígított)2,2');
    expect(inputs).toHaveTextContent('Hiányzó tétel— (nincs adat)');
  });

  it('alap, figyelmeztetés, devizaátváltás és a forrás részletei (minőség, érvényesség, hivatkozás, forrássor)', () => {
    const popover = open();
    expect(popover).toHaveTextContent('Alap: FY 2025');
    expect(popover).toHaveTextContent('⚠ Feltételezett 0.');
    expect(within(popover).getByTestId('formula-fx')).toHaveTextContent(
      '2,00 EUR → árfolyam 1,1000 EUR→USD',
    );
    const source = within(popover).getByTestId('formula-provenance');
    expect(source).toHaveTextContent('SzolgáltatóSEC EDGAR');
    expect(source).toHaveTextContent('MinőségA – hivatalos bejelentés');
    expect(source).toHaveTextContent('Érvényes2025. 12. 31.');
    expect(source).toHaveTextContent('Hivatkozás0000320193-26-000105');
    expect(source).toHaveTextContent('Forrássorus-gaap:EarningsPerShareDiluted');
  });

  it('közölt sor (képlet nélkül) és hiányzó adat oka; forrás nélkül jelzi', () => {
    const popover = open({
      ...PE,
      id: 'revenue',
      labelHu: 'Árbevétel',
      formula: null,
      inputs: [],
      warnings: [],
      fxNotes: [],
      status: 'missing',
      value: null,
      reasonHu: 'A forrás nem közölte ezt az adatot.',
      provenance: null,
    });
    expect(popover).toHaveTextContent('Árbevétel');
    expect(popover).toHaveTextContent('Nincs adat');
    expect(popover).toHaveTextContent('A forrás nem közölte ezt az adatot.');
    expect(popover).toHaveTextContent('Nincs forrásadat.');
    expect(within(popover).queryByTestId('formula-inputs')).not.toBeInTheDocument();
  });

  it('érték-változat: maga az érték a gomb, leíró címkével', () => {
    render(
      <FormulaInfo metric={PE} sourceLabel="SEC EDGAR" qualityLabel={null} variant="value">
        20,0×
      </FormulaInfo>,
    );
    const trigger = screen.getByRole('button', { name: 'P/E, FY 2025 – képlet és forrás' });
    expect(trigger).toHaveTextContent('20,0×');
    fireEvent.click(trigger);
    expect(screen.getByTestId('formula-info')).toBeInTheDocument();
  });
});
