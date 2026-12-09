import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { dashboard } from '../../test/dashboardData';
import { Funnel } from './Funnel';

function renderFunnel() {
  const { funnel, funnel_since } = dashboard();
  render(<Funnel steps={funnel} since={funnel_since} />);
}

describe('Funnel', () => {
  it('describes each stage reached with its deals, value and share', () => {
    renderFunnel();
    const list = screen.getByRole('list', { name: /Sales funnel, deals created since/ });
    const rows = within(list).getAllByRole('listitem');
    expect(rows.map((r) => r.getAttribute('aria-label'))).toEqual([
      'New: 40 deals, $800,000, Started',
      'Qualified: 25 deals, $500,000, 63% of previous',
      'Won: 1 deal, $100,000, 20% of previous',
    ]);
  });

  it('shows exact figures on hover', () => {
    renderFunnel();
    const won = screen.getByRole('listitem', { name: /^Won/ });

    fireEvent.mouseEnter(won);
    expect(screen.getByRole('status')).toHaveTextContent('Reached Won');
    expect(screen.getByRole('status')).toHaveTextContent("20% of the previous stage's value");
    fireEvent.mouseLeave(won);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    fireEvent.mouseEnter(screen.getByRole('listitem', { name: /^New/ }));
    const tip = screen.getByRole('status');
    expect(tip).toHaveTextContent('Reached New$800,000 · 40 deals');
    expect(tip).not.toHaveTextContent('previous');
  });

  it('gives the same figures as a table', async () => {
    renderFunnel();
    await userEvent.click(screen.getByRole('button', { name: 'View as table' }));
    const table = screen.getByRole('table', { name: 'Sales funnel' });
    const cells = within(table)
      .getAllByRole('row')
      .slice(1)
      .map((row) =>
        within(row)
          .getAllByRole('cell')
          .map((c) => c.textContent),
      );
    expect(cells).toEqual([
      ['New', '40', '$800,000', ''],
      ['Qualified', '25', '$500,000', '63%'],
      ['Won', '1', '$100,000', '20%'],
    ]);
  });
});
