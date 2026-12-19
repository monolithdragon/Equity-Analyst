import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DeltaValue } from './delta-value';

describe('DeltaValue', () => {
  it('emelkedés: szöveg, képernyőolvasó-címke és nyereségszín', () => {
    render(<DeltaValue direction="up" text="+1,25%" />);
    expect(screen.getByText('+1,25%')).toBeInTheDocument();
    expect(screen.getByText('(emelkedés)')).toBeInTheDocument();
    expect(screen.getByText('+1,25%').parentElement).toHaveClass('text-gain');
  });
  it('csökkenés: veszteségszín', () => {
    render(<DeltaValue direction="down" text="−3,10%" />);
    expect(screen.getByText('(csökkenés)')).toBeInTheDocument();
    expect(screen.getByText('−3,10%').parentElement).toHaveClass('text-loss');
  });
  it('változatlan: semleges szín', () => {
    render(<DeltaValue direction="flat" text="0,00%" />);
    expect(screen.getByText('(változatlan)')).toBeInTheDocument();
    expect(screen.getByText('0,00%').parentElement).toHaveClass('text-ink-muted');
  });
});
