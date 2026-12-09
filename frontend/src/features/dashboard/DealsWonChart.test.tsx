import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { MonthPoint } from '../../api/types';
import { hoverChart } from '../../test/charts';
import { DealsWonChart } from './DealsWonChart';
import { months } from '../../test/dashboardData';

vi.mock('recharts', async (importOriginal) =>
  (await import('../../test/charts')).fixedSizeRecharts(importOriginal),
);

function barLabels(container: HTMLElement) {
  return Array.from(container.querySelectorAll('.recharts-label-list text')).map(
    (t) => t.textContent,
  );
}

describe('DealsWonChart', () => {
  it('lists every month for screen readers', () => {
    render(<DealsWonChart months={months()} />);
    const chart = screen.getByRole('img', { name: /^Deals won by month, last 12 months\./ });
    expect(chart.getAttribute('aria-label')).toContain('July 2025: 0, August 2025: 3');
    expect(chart.getAttribute('aria-label')).toContain('June 2026: 2.');
  });

  it('labels the highest months and this month', () => {
    const { container } = render(<DealsWonChart months={months()} />);
    // The highest finished count is 4, in January and February 2026; June is partial.
    expect(barLabels(container)).toEqual(['4', '4', '2']);
  });

  it('labels only this month when too many months tie', () => {
    const tied: MonthPoint[] = months().map((m) => ({ ...m, won_count: m.partial ? 1 : 2 }));
    const { container } = render(<DealsWonChart months={tied} />);
    expect(barLabels(container)).toEqual(['1']);
  });

  it('shows the month and its count on hover', async () => {
    const { container } = render(<DealsWonChart months={months()} />);
    hoverChart(container, 560);
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('June 2026, so far'));
    expect(screen.getByRole('status')).toHaveTextContent('2 deals won');
  });

  it('says "1 deal won" for a single deal', async () => {
    const single = months().map((m) => ({ ...m, won_count: 1 }));
    const { container } = render(<DealsWonChart months={single} />);
    hoverChart(container, 60);
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('1 deal won'));
    expect(screen.getByRole('status')).not.toHaveTextContent('so far');
  });

  it('gives the same figures as a table', async () => {
    render(<DealsWonChart months={months()} />);
    await userEvent.click(screen.getByRole('button', { name: 'View as table' }));
    const rows = within(screen.getByRole('table', { name: 'Deals won by month' })).getAllByRole(
      'row',
    );
    expect(rows).toHaveLength(13);
    expect(rows[12]).toHaveTextContent('June 2026 (so far)2');
  });
});
