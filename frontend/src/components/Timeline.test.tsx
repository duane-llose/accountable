import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import type { TimelineEntry } from '../api/types';
import { mockApi, renderWithProviders } from '../test/render';
import { setToday } from '../test/setup';
import { Timeline } from './Timeline';
import { vi } from 'vitest';

afterEach(() => vi.unstubAllGlobals());

const deal = { id: 7, name: 'Fleet tracking' };
const nadia = { id: 3, name: 'Nadia Kerr' };

function activity(id: number, fields: Partial<TimelineEntry> = {}): TimelineEntry {
  return {
    kind: 'activity',
    id,
    type: 'call',
    description: `Activity ${id}`,
    occurred_at: '2026-06-14T15:00:00Z',
    follow_up_date: null,
    follow_up_done: false,
    from_stage: null,
    to_stage: null,
    contact: nadia,
    deal,
    organization: { id: 1, name: 'Acme' },
    ...fields,
  };
}

function stageChange(
  id: number,
  from: TimelineEntry['from_stage'],
  to: TimelineEntry['to_stage'],
): TimelineEntry {
  return {
    ...activity(id),
    kind: 'stage_change',
    type: null,
    description: null,
    contact: null,
    from_stage: from,
    to_stage: to,
  };
}

describe('Timeline', () => {
  it('shows activities and stage changes', async () => {
    mockApi({
      'GET /deals/7/timeline': {
        items: [
          activity(1, { description: 'Pricing call' }),
          stageChange(2, 'proposal', 'negotiation'),
          stageChange(3, null, 'new'),
        ],
        next_cursor: null,
      },
    });
    renderWithProviders(<Timeline kind="deals" id={7} />);
    expect(await screen.findByText('Pricing call')).toBeVisible();
    expect(screen.getByText('Moved from Proposal to Negotiation')).toBeVisible();
    expect(screen.getByText('Deal created at New')).toBeVisible();
  });

  it('shows the linked record only when it is not the current page', async () => {
    mockApi({ 'GET /deals/7/timeline': { items: [activity(1)], next_cursor: null } });
    renderWithProviders(<Timeline kind="deals" id={7} />);
    expect(await screen.findByRole('link', { name: 'Nadia Kerr' })).toHaveAttribute(
      'href',
      '/contacts/3',
    );
    expect(screen.queryByRole('link', { name: 'Fleet tracking' })).toBeNull();
  });

  it('marks overdue and due-soon follow-ups', async () => {
    setToday('2026-06-15T12:00:00');
    mockApi({
      'GET /contacts/3/timeline': {
        items: [
          activity(1, { follow_up_date: '2026-06-10', description: 'Overdue one' }),
          activity(2, { follow_up_date: '2026-06-17', description: 'Soon one' }),
          activity(3, { follow_up_date: '2026-07-30', description: 'Later one' }),
        ],
        next_cursor: null,
      },
    });
    renderWithProviders(<Timeline kind="contacts" id={3} />);
    expect(await screen.findByText('Jun 10')).toHaveClass('badge-soft-overdue');
    expect(screen.getByText('Jun 17')).toHaveClass('badge-soft-soon');
    expect(screen.getByText('Jul 30')).toHaveClass('badge-soft-later');
  });

  it('the checkbox marks the follow-up done', async () => {
    const { calls } = mockApi({
      'GET /deals/7/timeline': {
        items: [activity(5, { follow_up_date: '2026-06-20' })],
        next_cursor: null,
      },
      'PATCH /activities/5': activity(5, { follow_up_date: '2026-06-20', follow_up_done: true }),
    });
    renderWithProviders(<Timeline kind="deals" id={7} />);
    await userEvent.click(
      await screen.findByRole('checkbox', { name: /Mark follow-up on Jun 20 done/ }),
    );
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH')).toBe(true));
    const patch = calls.find((c) => c.method === 'PATCH')!;
    expect(patch.url.pathname).toBe('/api/activities/5');
    expect(patch.body).toEqual({ follow_up_done: true });
  });

  it('Show more loads the next page', async () => {
    const { calls } = mockApi({
      'GET /deals/7/timeline': (url: URL) =>
        url.searchParams.get('before')
          ? { items: [activity(31, { description: 'Older entry' })], next_cursor: null }
          : { items: [activity(1, { description: 'Newer entry' })], next_cursor: 'cursor-1' },
    });
    renderWithProviders(<Timeline kind="deals" id={7} />);
    await screen.findByText('Newer entry');
    await userEvent.click(screen.getByRole('button', { name: 'Show more' }));
    expect(await screen.findByText('Older entry')).toBeVisible();
    expect(screen.getByText('Newer entry')).toBeVisible();
    expect(calls.at(-1)!.url.searchParams.get('before')).toBe('cursor-1');
    expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull();
  });
});
