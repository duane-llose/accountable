import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '../../test/render';
import { entry } from '../../test/dashboardData';
import { RecentActivity } from './RecentActivity';

function titles() {
  const list = screen.getByRole('list', { name: 'Recent activity' });
  return within(list)
    .getAllByRole('listitem')
    .map((item) => item.querySelector('.ra-title')?.textContent);
}

describe('RecentActivity', () => {
  it('says so when nothing has been logged', () => {
    renderWithProviders(<RecentActivity entries={[]} />);
    expect(screen.getByText('Nothing logged yet.')).toBeInTheDocument();
  });

  it('names each activity by its contact and deal, or what is left', () => {
    renderWithProviders(
      <RecentActivity
        entries={[
          entry(1, { type: 'call' }),
          entry(2, { type: 'email', deal: null }),
          entry(3, { type: 'note', contact: null }),
          entry(4, { type: 'note', contact: null, deal: null }),
        ]}
      />,
    );
    expect(titles()).toEqual([
      'Call with Nadia Kerr · Fleet tracking',
      'Email to Nadia Kerr',
      'Note on Fleet tracking',
      'Note',
    ]);
    expect(screen.getAllByRole('link', { name: 'Nadia Kerr' })[0]).toHaveAttribute(
      'href',
      '/contacts/3',
    );
    expect(screen.getAllByRole('link', { name: 'Fleet tracking' })[0]).toHaveAttribute(
      'href',
      '/deals/7',
    );
  });

  it('shows only the first line of a description', () => {
    renderWithProviders(
      <RecentActivity entries={[entry(1, { description: 'Agreed terms\nSend contract' })]} />,
    );
    expect(screen.getByText('Agreed terms')).toBeInTheDocument();
    expect(screen.queryByText(/Send contract/)).not.toBeInTheDocument();
  });

  it('describes stage changes, with the deal when there is one', () => {
    const change = { kind: 'stage_change' as const, type: null, description: null };
    renderWithProviders(
      <RecentActivity
        entries={[
          entry(5, { ...change, from_stage: 'new', to_stage: 'qualified' }),
          entry(6, { ...change, from_stage: null, to_stage: 'new', deal: null }),
        ]}
      />,
    );
    expect(titles()).toEqual([
      'Moved from New to Qualified · Fleet tracking',
      'Deal created at New',
    ]);
  });
});
