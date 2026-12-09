import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TimelineEntry } from '../../api/types';
import { META } from '../../test/meta';
import { mockApi } from '../../test/render';
import { emptyTimeline, makeDeal, renderRoutes } from '../../test/records';
import { DealPage } from './DealPage';

afterEach(() => vi.unstubAllGlobals());

function show(path = '/deals/7') {
  return renderRoutes(path, { '/deals/:id': <DealPage /> });
}

const common = { 'GET /meta': META, 'GET /deals/7/timeline': emptyTimeline };

const note: TimelineEntry = {
  kind: 'activity',
  id: 12,
  type: 'note',
  description: 'Sent the proposal',
  occurred_at: '2026-06-14T15:00:00Z',
  follow_up_date: null,
  follow_up_done: false,
  from_stage: null,
  to_stage: null,
  contact: null,
  deal: { id: 7, name: 'Fleet tracking' },
  organization: { id: 1, name: 'Acme Freight' },
};

describe('DealPage', () => {
  it('shows the deal with its figures and links', async () => {
    mockApi({ ...common, 'GET /deals/7': makeDeal() });
    show();
    expect(await screen.findByRole('heading', { name: 'Fleet tracking', level: 1 })).toBeVisible();
    expect(screen.getAllByRole('link', { name: 'Acme Freight' })[0]).toHaveAttribute(
      'href',
      '/organizations/1',
    );
    expect(screen.getByRole('link', { name: 'Nadia Kerr' })).toHaveAttribute('href', '/contacts/3');
    expect(screen.getByText('50%')).toBeVisible();
    expect(screen.getByText('$6,250')).toBeVisible();
    expect(screen.getByText('Jul 1, 2026')).toBeVisible();
    expect(screen.queryByText('Late')).not.toBeInTheDocument();
    expect(await screen.findByText('Nothing logged on this deal yet.')).toBeVisible();
  });

  it('marks a late deal and one with no main contact', async () => {
    mockApi({ ...common, 'GET /deals/7': makeDeal({ late: true, contact: null }) });
    show();
    await screen.findByRole('heading', { name: 'Fleet tracking', level: 1 });
    expect(screen.getAllByText('Late').length).toBeGreaterThan(0);
    expect(screen.getByText('No main contact')).toBeVisible();
  });

  it('says when the deal is missing', async () => {
    mockApi({
      'GET /deals/7': () => {
        throw [404, { detail: 'Deal not found.' }];
      },
    });
    show();
    expect(await screen.findByText('Deal not found.')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Deals' })).toHaveAttribute('href', '/deals');
  });

  it('retries after a failed load', async () => {
    let fail = true;
    mockApi({
      ...common,
      'GET /deals/7': () => {
        if (fail) throw [500, { detail: 'Boom' }];
        return makeDeal();
      },
    });
    show();
    expect(await screen.findByText("Couldn't load the deal.")).toBeVisible();
    fail = false;
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('heading', { name: 'Fleet tracking', level: 1 })).toBeVisible();
  });

  it('logs an activity with the deal and its contact picked', async () => {
    mockApi({ ...common, 'GET /deals/7': makeDeal() });
    show();
    await userEvent.click(await screen.findByRole('button', { name: 'Log activity' }));
    const dialog = await screen.findByRole('dialog', { name: 'Log activity' });
    expect(within(dialog).getByRole('combobox', { name: /Deal/ })).toHaveTextContent(
      'Fleet tracking',
    );
    expect(within(dialog).getByRole('combobox', { name: /Contact/ })).toHaveTextContent(
      'Nadia Kerr',
    );
  });

  it('edits an activity from the timeline', async () => {
    mockApi({
      ...common,
      'GET /deals/7': makeDeal(),
      'GET /deals/7/timeline': { items: [note], next_cursor: null },
    });
    show();
    await screen.findByText('Sent the proposal');
    await userEvent.click(screen.getByRole('button', { name: 'Edit activity' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit activity' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('opens the edit form', async () => {
    mockApi({ ...common, 'GET /deals/7': makeDeal() });
    show();
    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit deal' });
    await waitFor(() =>
      expect(within(dialog).getByLabelText(/^Name/)).toHaveValue('Fleet tracking'),
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('goes back to the list after deleting', async () => {
    mockApi({
      ...common,
      'GET /deals/7': makeDeal(),
      'GET /deals/7/delete-impact': { contacts: 0, deals: 0, activities: 0 },
      'DELETE /deals/7': undefined,
    });
    show();
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Fleet tracking?' });
    await within(dialog).findByText("This can't be undone.");
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Somewhere else')).toBeVisible();
    expect(screen.getByRole('status', { name: 'Location' })).toHaveTextContent('/deals');
  });

  it('stays when the delete is cancelled', async () => {
    mockApi({
      ...common,
      'GET /deals/7': makeDeal(),
      'GET /deals/7/delete-impact': { contacts: 0, deals: 0, activities: 0 },
    });
    show();
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('alertdialog');
    await within(dialog).findByText("This can't be undone.");
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  });
});
