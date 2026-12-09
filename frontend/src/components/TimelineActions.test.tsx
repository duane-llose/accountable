import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TimelineEntry } from '../api/types';
import { mockApi, renderWithProviders } from '../test/render';
import { Timeline } from './Timeline';

afterEach(() => vi.unstubAllGlobals());

function entry(id: number, fields: Partial<TimelineEntry> = {}): TimelineEntry {
  return {
    kind: 'activity',
    id,
    type: 'note',
    description: `Note ${id}`,
    occurred_at: '2026-06-14T15:00:00Z',
    follow_up_date: null,
    follow_up_done: false,
    from_stage: null,
    to_stage: null,
    contact: { id: 3, name: 'Nadia Kerr' },
    deal: { id: 7, name: 'Fleet tracking' },
    organization: { id: 1, name: 'Acme' },
    ...fields,
  };
}

const page = (items: TimelineEntry[]) => ({ items, next_cursor: null });

describe('Timeline', () => {
  it('shows a loading state, then its own empty message', async () => {
    mockApi({ 'GET /organizations/1/timeline': page([]) });
    renderWithProviders(
      <Timeline kind="organizations" id={1} emptyMessage="No activity for Acme yet." />,
    );
    expect(screen.getByRole('status', { name: 'Loading timeline' })).toBeInTheDocument();
    expect(await screen.findByText('No activity for Acme yet.')).toBeVisible();
  });

  it("says when it couldn't load, and Retry loads it", async () => {
    let fail = true;
    mockApi({
      'GET /deals/7/timeline': () => {
        if (fail) throw [500, { detail: 'Boom.' }];
        return page([entry(1)]);
      },
    });
    renderWithProviders(<Timeline kind="deals" id={7} />);
    expect(
      await screen.findByRole('heading', { name: "Couldn't load the timeline." }),
    ).toBeVisible();
    fail = false;
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Note 1')).toBeVisible();
  });

  it('Edit hands the entry to the page', async () => {
    const onEdit = vi.fn();
    mockApi({ 'GET /deals/7/timeline': page([entry(1)]) });
    renderWithProviders(<Timeline kind="deals" id={7} onEdit={onEdit} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Edit activity' }));
    expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }));
  });

  it('deletes an activity after asking', async () => {
    let entries = [entry(1), entry(2)];
    const { calls } = mockApi({
      'GET /deals/7/timeline': () => page(entries),
      'DELETE /activities/2': () => {
        entries = [entry(1)];
        return undefined;
      },
    });
    renderWithProviders(<Timeline kind="deals" id={7} />);
    await screen.findByText('Note 2');
    await userEvent.click(screen.getAllByRole('button', { name: 'Delete activity' })[1]);
    const dialog = await screen.findByRole('alertdialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(screen.queryByText('Note 2')).toBeNull());
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(calls.some((c) => c.method === 'DELETE')).toBe(true);
  });

  it('Cancel keeps the activity', async () => {
    const { calls } = mockApi({ 'GET /deals/7/timeline': page([entry(1)]) });
    renderWithProviders(<Timeline kind="deals" id={7} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Delete activity' }));
    await userEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' }),
    );
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(screen.getByText('Note 1')).toBeVisible();
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false);
  });

  it("links a stage change to its deal on other records' pages, but not on the deal's own", async () => {
    const change = entry(4, {
      kind: 'stage_change',
      type: null,
      description: null,
      contact: null,
      from_stage: 'new',
      to_stage: 'qualified',
    });
    mockApi({
      'GET /organizations/1/timeline': page([change]),
      'GET /deals/7/timeline': page([change]),
    });
    const { unmount } = renderWithProviders(<Timeline kind="organizations" id={1} />);
    expect(await screen.findByRole('link', { name: 'Fleet tracking' })).toHaveAttribute(
      'href',
      '/deals/7',
    );
    unmount();

    renderWithProviders(<Timeline kind="deals" id={7} />);
    expect(await screen.findByText('Moved from New to Qualified')).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Fleet tracking' })).toBeNull();
  });

  it("leaves out the contact on the contact's own page", async () => {
    mockApi({
      'GET /contacts/3/timeline': page([
        entry(1, { type: 'email', follow_up_done: true, follow_up_date: '2026-06-01' }),
      ]),
    });
    renderWithProviders(<Timeline kind="contacts" id={3} />);
    expect(await screen.findByRole('link', { name: 'Fleet tracking' })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Nadia Kerr' })).toBeNull();
    expect(screen.getByText('Follow up')).toHaveClass('tl-done');
  });
});
