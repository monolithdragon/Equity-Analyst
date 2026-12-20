import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { activeTabSegment, StockTabs } from './stock-tabs';

const ID = '3f2a1b4c-0000-4000-8000-000000000001';
const pathname = vi.hoisted(() => ({ current: '/' }));
vi.mock('next/navigation', () => ({ usePathname: () => pathname.current }));

describe('activeTabSegment', () => {
  it('az URL utolsó szakaszából adja az aktív fület', () => {
    expect(activeTabSegment(`/stocks/${ID}`, ID)).toBe('');
    expect(activeTabSegment(`/stocks/${ID}/`, ID)).toBe('');
    expect(activeTabSegment(`/stocks/${ID}/growth`, ID)).toBe('growth');
    expect(activeTabSegment(`/stocks/${ID}/balance-sheet/extra`, ID)).toBe('balance-sheet');
    expect(activeTabSegment('/etfs/x', ID)).toBe('');
  });
});

describe('StockTabs', () => {
  it('10 fül linkként, az aktív `aria-current="page"`-dzsel', () => {
    pathname.current = `/stocks/${ID}/valuation`;
    render(<StockTabs instrumentId={ID} />);
    const nav = screen.getByRole('navigation', { name: 'Részvényelemzés fülei' });
    const links = nav.querySelectorAll('a');
    expect(links).toHaveLength(10);
    const active = screen.getByRole('link', { name: 'Értékeltség' });
    expect(active).toHaveAttribute('aria-current', 'page');
    expect(active).toHaveAttribute('href', `/stocks/${ID}/valuation`);
    expect(screen.getByRole('link', { name: 'Áttekintés' })).toHaveAttribute(
      'href',
      `/stocks/${ID}`,
    );
    expect(screen.getByRole('link', { name: 'Áttekintés' })).not.toHaveAttribute('aria-current');
  });
});
