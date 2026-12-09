import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FollowUps as FollowUpsData } from '../../api/types';
import { mockApi, renderWithProviders } from '../../test/render';
import { entry } from '../../test/dashboardData';
import { FollowUps } from './FollowUps';

afterEach(() => vi.unstubAllGlobals());

const empty = { count: 0, items: [] };

function followUps(): FollowUpsData {
  return {
    overdue: {
      count: 1,
      items: [entry(1, { description: 'Send the proposal', follow_up_date: '2026-06-10' })],
    },
    today: empty,
    upcoming: {
      count: 2,
      items: [
        entry(2, {
          description: 'Call back',
          follow_up_date: '2026-06-18',
          deal: null,
        }),
        entry(3, {
          type: 'note',
          description: 'Check in',
          follow_up_date: '2026-06-19',
          deal: null,
          contact: null,
        }),
      ],
    },
  };
}

describe('FollowUps', () => {
  it('groups the follow-ups due, leaving out empty groups', async () => {
    mockApi({ 'GET /follow-ups': followUps() });
    renderWithProviders(<FollowUps />);

    const overdue = await screen.findByRole('region', { name: 'Overdue' });
    expect(overdue).toHaveTextContent('Send the proposal');
    expect(within(overdue).getByRole('link', { name: 'Fleet tracking' })).toHaveAttribute(
      'href',
      '/deals/7',
    );
    expect(screen.queryByRole('region', { name: 'Due today' })).not.toBeInTheDocument();

    const upcoming = screen.getByRole('region', { name: 'Next 7 days' });
    expect(within(upcoming).getByRole('heading')).toHaveTextContent('Next 7 days2');
    expect(within(upcoming).getByRole('link', { name: 'Nadia Kerr' })).toHaveAttribute(
      'href',
      '/contacts/3',
    );
    expect(within(upcoming).getAllByRole('link')).toHaveLength(1);
  });

  it('marks a follow-up done with its checkbox', async () => {
    const { calls } = mockApi({
      'GET /follow-ups': followUps(),
      'PATCH /activities/1': entry(1, { follow_up_done: true }),
    });
    renderWithProviders(<FollowUps />);

    await userEvent.click(
      await screen.findByRole('checkbox', { name: 'Mark "Send the proposal" done' }),
    );
    await waitFor(() =>
      expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({ follow_up_done: true }),
    );
  });

  it('says so when none are due', async () => {
    mockApi({ 'GET /follow-ups': { overdue: empty, today: empty, upcoming: empty } });
    renderWithProviders(<FollowUps />);
    expect(await screen.findByText('No follow-ups due.')).toBeInTheDocument();
  });

  it('shows loading, then an error with a retry', async () => {
    let fail = true;
    mockApi({
      'GET /follow-ups': () => {
        if (fail) throw [500, { detail: 'Boom.' }];
        return followUps();
      },
    });
    renderWithProviders(<FollowUps />);
    expect(screen.getByRole('status', { name: 'Loading follow-ups' })).toBeInTheDocument();

    const retry = await screen.findByRole('button', { name: 'Retry' });
    fail = false;
    await userEvent.click(retry);
    expect(await screen.findByRole('region', { name: 'Overdue' })).toBeInTheDocument();
  });
});
