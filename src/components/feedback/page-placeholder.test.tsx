import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PagePlaceholder } from './page-placeholder';

describe('PagePlaceholder', () => {
  it('megjeleníti a címet, a leírást és a DEMO jelvényt', () => {
    render(<PagePlaceholder title="Részvények" description="Leírás" plannedPhase="07" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Részvények' })).toBeInTheDocument();
    expect(screen.getByText('Leírás')).toBeInTheDocument();
    expect(screen.getByTestId('demo-badge')).toHaveTextContent('DEMO');
  });
});
