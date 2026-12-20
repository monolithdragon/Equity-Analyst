import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ValueWithStatus } from './value-with-status';

describe('ValueWithStatus', () => {
  it('hiányzó adatnál „—” és az ok, nem 0', () => {
    render(<ValueWithStatus value={null} status="missing" reason="Nincs adat (forrás: SEC)" />);
    expect(screen.getByText('Nincs adat (forrás: SEC)')).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.queryByText('0')).not.toBeInTheDocument();
  });
  it('null érték „actual” státusszal is hiányzóként jelenik meg', () => {
    render(<ValueWithStatus value={null} status="actual" />);
    expect(screen.getByText('Nincs adat')).toBeInTheDocument();
  });
  it('nem értelmezhető érték: N/É', () => {
    render(
      <ValueWithStatus
        value="−12,3"
        status="not_meaningful"
        reason="Negatív EPS mellett a P/E nem értelmezhető"
      />,
    );
    expect(screen.getByText(/N\/É/)).toBeInTheDocument();
    expect(screen.queryByText('−12,3')).not.toBeInTheDocument();
  });
  it('nem értelmezhető, érték nélkül (a view model így adja): N/É, nem „—”', () => {
    render(
      <ValueWithStatus
        value={null}
        status="not_meaningful"
        reason="Nem értelmezhető – negatív EPS."
      />,
    );
    expect(screen.getByText(/N\/É/)).toBeInTheDocument();
    expect(screen.getByText(/negatív EPS/)).toBeInTheDocument();
    expect(screen.queryByText('—')).not.toBeInTheDocument();
  });
  it('becslés jelvénnyel', () => {
    render(<ValueWithStatus value="18,2×" status="estimate" />);
    expect(screen.getByText('18,2×')).toBeInTheDocument();
    expect(screen.getByText('Becslés')).toBeInTheDocument();
  });
  it('tényleges érték jelvény nélkül', () => {
    render(<ValueWithStatus value="1 234 Ft" status="actual" />);
    expect(screen.getByText('1 234 Ft')).toBeInTheDocument();
    expect(screen.queryByText('Becslés')).not.toBeInTheDocument();
  });
});
