import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { META } from '../../test/meta';
import { mockApi } from '../../test/render';
import { makeDeal, page, renderRoutes } from '../../test/records';
import { DealsPage } from './DealsPage';

afterEach(() => vi.unstubAllGlobals());

const fleet = makeDeal();
const lateDeal = makeDeal({
  id: 8,
  name: 'Warehouse scanners',
  contact: null,
  stage: 'negotiation',
  close_date: '2026-06-01',
  late: true,
});

function show(path = '/deals') {
  return renderRoutes(path, { '/deals': <DealsPage /> });
}

function lastList(api: ReturnType<typeof mockApi>) {
  return api.calls.filter((c) => c.method === 'GET' && c.url.pathname === '/api/deals').at(-1)!.url
    .searchParams;
}

describe('DealsPage', () => {
  it('lists deals with their figures, closing soonest first', async () => {
    const api = mockApi({ 'GET /deals': page([fleet, lateDeal]) });
    show();
    const table = await screen.findByRole('table', { name: 'Deals' });
    expect(screen.getByText('2 deals')).toBeVisible();
    expect(screen.getByRole('columnheader', { name: /Close date/ })).toHaveAttribute(
      'aria-sort',
      'ascending',
    );
    expect(lastList(api).get('sort')).toBe('close_date');
    const [, first, second] = within(table).getAllByRole('row');
    expect(within(first).getByRole('link', { name: 'Nadia Kerr' })).toHaveAttribute(
      'href',
      '/contacts/3',
    );
    expect(within(first).getByText('$12,500')).toBeVisible();
    expect(within(first).getByText('$6,250')).toBeVisible();
    expect(within(first).getByText('50%')).toBeVisible();
    expect(within(second).getByText('No main contact')).toBeVisible();
    expect(within(second).getByText('Late')).toBeVisible();
  });

  it('shows only open, won or lost deals', async () => {
    const api = mockApi({ 'GET /deals': page([fleet]) });
    show();
    await screen.findByRole('table');
    await userEvent.click(screen.getByRole('radio', { name: 'Won' }));
    await waitFor(() => expect(lastList(api).get('state')).toBe('won'));
    expect(screen.getByRole('status', { name: 'Location' })).toHaveTextContent('/deals?state=won');
    await userEvent.click(screen.getByRole('radio', { name: 'All' }));
    await waitFor(() => expect(lastList(api).get('state')).toBeNull());
  });

  it('says when no deals match, and offers the first deal when there are none', async () => {
    mockApi({ 'GET /deals': page([]), 'GET /meta': META });
    const view = show('/deals?search=zz');
    expect(await screen.findByText('No deals match this search.')).toBeVisible();
    view.unmount();

    show();
    expect(await screen.findByText('No deals yet.')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Add a deal' }));
    expect(await screen.findByRole('dialog', { name: 'Add deal' })).toBeVisible();
  });

  it('shows an error when the list fails to load', async () => {
    let fail = true;
    mockApi({
      'GET /deals': () => {
        if (fail) throw [500, { detail: 'Boom' }];
        return page([fleet]);
      },
    });
    show();
    expect(await screen.findByText("Couldn't load the deals.")).toBeVisible();
    fail = false;
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('table')).toBeVisible();
  });

  it('sorts, searches and pages', async () => {
    const api = mockApi({ 'GET /deals': page([fleet], 60) });
    show();
    await screen.findByRole('table');
    await userEvent.click(screen.getByRole('button', { name: /Value/ }));
    await waitFor(() => expect(lastList(api).get('sort')).toBe('value'));
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
    await waitFor(() => expect(lastList(api).get('page')).toBe('2'));
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search deals' }), 'fleet{Enter}');
    await waitFor(() => expect(lastList(api).get('search')).toBe('fleet'));
    expect(screen.getByRole('status', { name: 'Location' })).toHaveTextContent(
      '/deals?sort=value&search=fleet',
    );
  });

  it('opens the add and edit forms', async () => {
    mockApi({ 'GET /deals': page([fleet]), 'GET /deals/7': fleet, 'GET /meta': META });
    show();
    await screen.findByRole('table');
    await userEvent.click(screen.getByRole('button', { name: 'Add deal' }));
    let dialog = await screen.findByRole('dialog', { name: 'Add deal' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await userEvent.click(screen.getByRole('button', { name: 'Edit Fleet tracking' }));
    dialog = await screen.findByRole('dialog', { name: 'Edit deal' });
    await waitFor(() =>
      expect(within(dialog).getByLabelText(/^Name/)).toHaveValue('Fleet tracking'),
    );
  });

  it('deletes a deal after asking', async () => {
    const api = mockApi({
      'GET /deals': page([fleet]),
      'GET /deals/7/delete-impact': { contacts: 0, deals: 0, activities: 2 },
      'DELETE /deals/7': undefined,
    });
    show();
    await screen.findByRole('table');
    await userEvent.click(screen.getByRole('button', { name: 'Delete Fleet tracking' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Fleet tracking?' });
    expect(
      await within(dialog).findByText(/2 activities linked only to this deal will be deleted/),
    ).toBeVisible();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(api.calls.some((c) => c.method === 'DELETE')).toBe(true);
  });

  it('closes the delete dialog on Cancel', async () => {
    mockApi({
      'GET /deals': page([fleet]),
      'GET /deals/7/delete-impact': { contacts: 0, deals: 0, activities: 0 },
    });
    show();
    await screen.findByRole('table');
    await userEvent.click(screen.getByRole('button', { name: 'Delete Fleet tracking' }));
    const dialog = await screen.findByRole('alertdialog');
    await within(dialog).findByText("This can't be undone.");
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  });
});
