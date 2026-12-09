import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { hoverChart } from '../../test/charts';
import { months } from '../../test/dashboardData';
import { RevenueChart, toRows } from './RevenueChart';

vi.mock('recharts', async (importOriginal) =>
  (await import('../../test/charts')).fixedSizeRecharts(importOriginal),
);

describe('toRows', () => {
  it('tags the highest finished month and this month so far', () => {
    const rows = toRows(months());
    expect(rows.filter((r) => r.tag).map((r) => [r.month, r.tag])).toEqual([
      ['2026-05', '$200k'],
      ['2026-06', '$20k so far'],
    ]);
  });

  it('draws finished months solid and the last stretch dashed', () => {
    const rows = toRows(months());
    expect(rows.at(-1)).toMatchObject({ solid: null, dashed: 20_000, partial: true });
    expect(rows.at(-2)).toMatchObject({ solid: 200_000, dashed: 200_000 });
    expect(rows[0]).toMatchObject({ solid: 50_000, dashed: null });
  });

  it('tags nothing but this month when nothing was won', () => {
    const quiet = months().map((m) => ({ ...m, won_value_cents: 0 }));
    expect(toRows(quiet).filter((r) => r.tag)).toHaveLength(1);
  });
});

describe('RevenueChart', () => {
  it('summarizes the chart for screen readers and labels its points', () => {
    const { container } = render(<RevenueChart months={months()} />);
    expect(
      screen.getByRole('img', {
        name: 'Revenue won by month, last 12 months. Highest: May 2026, $200,000. June 2026 so far: $20,000.',
      }),
    ).toBeInTheDocument();
    const labels = Array.from(container.querySelectorAll('text')).map((t) => t.textContent);
    expect(labels).toContain('$200k');
    expect(labels).toContain('$20k so far');
  });

  it('shows the month and its exact figures on hover', async () => {
    const { container } = render(<RevenueChart months={months()} />);
    hoverChart(container, 560);
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('June 2026, so far'));
    expect(screen.getByRole('status')).toHaveTextContent('$20,000 · 2 deals');
  });

  it('gives the same figures as a table', async () => {
    render(<RevenueChart months={months()} />);
    await userEvent.click(screen.getByRole('button', { name: 'View as table' }));
    const table = screen.getByRole('table', { name: 'Revenue won by month' });
    const rows = within(table).getAllByRole('row');
    expect(rows).toHaveLength(13);
    expect(rows[1]).toHaveTextContent('July 2025$50,000');
    expect(rows[12]).toHaveTextContent('June 2026 (so far)$20,0002');
  });
});
