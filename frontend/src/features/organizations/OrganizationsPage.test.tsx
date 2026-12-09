import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { META } from '../../test/meta';
import { mockApi } from '../../test/render';
import { makeOrganization, makeOrganizationRow, page, renderRoutes } from '../../test/records';
import { OrganizationsPage } from './OrganizationsPage';

afterEach(() => vi.unstubAllGlobals());

const acme = makeOrganizationRow();
const birch = makeOrganizationRow({
  id: 2,
  name: 'Birch Retail',
  website: null,
  industry: null,
  contact_count: 0,
  open_deal_count: 0,
  open_pipeline_cents: 0,
});

function show(path = '/organizations') {
  return renderRoutes(path, { '/organizations': <OrganizationsPage /> });
}

function listCalls(api: ReturnType<typeof mockApi>) {
  return api.calls.filter((c) => c.method === 'GET' && c.url.pathname === '/api/organizations');
}

describe('OrganizationsPage', () => {
  it('lists organizations with their counts and websites', async () => {
    mockApi({ 'GET /organizations': page([acme, birch]) });
    show();
    const table = await screen.findByRole('table', { name: 'Organizations' });
    expect(screen.getByText('2 organizations')).toBeVisible();
    const rows = within(table).getAllByRole('row');
    expect(within(rows[1]).getByRole('link', { name: 'Acme Freight' })).toHaveAttribute(
      'href',
      '/organizations/1',
    );
    expect(within(rows[1]).getByRole('link', { name: 'acme.example' })).toHaveAttribute(
      'href',
      'https://acme.example/',
    );
    expect(within(rows[1]).getByText('$12,500')).toBeVisible();
    expect(within(rows[2]).getByText('None')).toBeVisible();
  });

  it('sorts by a heading, ascending first and then descending', async () => {
    const api = mockApi({ 'GET /organizations': page([acme, birch]) });
    show();
    await screen.findByRole('table');
    expect(screen.getByRole('columnheader', { name: /Name/ })).toHaveAttribute(
      'aria-sort',
      'ascending',
    );

    await userEvent.click(screen.getByRole('button', { name: /Industry/ }));
    expect(screen.getByRole('status', { name: 'Location' })).toHaveTextContent(
      '/organizations?sort=industry',
    );
    await userEvent.click(screen.getByRole('button', { name: /Industry/ }));
    await waitFor(() =>
      expect(screen.getByRole('columnheader', { name: /Industry/ })).toHaveAttribute(
        'aria-sort',
        'descending',
      ),
    );
    const last = listCalls(api).at(-1)!.url.searchParams;
    expect(last.get('sort')).toBe('industry');
    expect(last.get('order')).toBe('desc');
  });

  it('searches as you type and says when nothing matches', async () => {
    const api = mockApi({
      'GET /organizations': (url: URL) =>
        url.searchParams.get('search') ? page([]) : page([acme, birch]),
    });
    show();
    await screen.findByRole('table');
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search organizations' }), 'zz');
    expect(await screen.findByText('No organizations match "zz".')).toBeVisible();
    expect(listCalls(api).at(-1)!.url.searchParams.get('search')).toBe('zz');
  });

  it('pages through the results', async () => {
    const api = mockApi({
      'GET /organizations': (url: URL) =>
        page([acme], 120, Number(url.searchParams.get('page') ?? 1)),
    });
    show();
    expect(await screen.findByText('1–50 of 120')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(await screen.findByText('51–100 of 120')).toBeVisible();
    expect(listCalls(api).at(-1)!.url.searchParams.get('page')).toBe('2');
  });

  it('starts from the page in the address', async () => {
    const api = mockApi({ 'GET /organizations': page([acme], 120, 3) });
    show('/organizations?page=3&sort=contacts&order=desc');
    expect(await screen.findByText('101–120 of 120')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
    const params = listCalls(api)[0].url.searchParams;
    expect(params.get('page')).toBe('3');
    expect(params.get('sort')).toBe('contacts');
  });

  it('offers to add the first organization when there are none', async () => {
    mockApi({ 'GET /organizations': page([]), 'GET /meta': META });
    show();
    expect(await screen.findByText('No organizations yet.')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Add an organization' }));
    expect(await screen.findByRole('dialog', { name: 'Add organization' })).toBeVisible();
  });

  it('shows an error with Retry when the list fails to load', async () => {
    let fail = true;
    mockApi({
      'GET /organizations': () => {
        if (fail) throw [500, { detail: 'Boom' }];
        return page([acme]);
      },
    });
    show();
    expect(await screen.findByText("Couldn't load the organizations.")).toBeVisible();
    fail = false;
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('table')).toBeVisible();
  });

  it('adds an organization', async () => {
    const api = mockApi({
      'GET /organizations': page([acme]),
      'GET /meta': META,
      'POST /organizations': (_url: URL, init?: RequestInit) =>
        makeOrganization({ id: 9, ...JSON.parse(String(init?.body)) }),
    });
    show();
    await screen.findByRole('table');
    await userEvent.click(screen.getByRole('button', { name: 'Add organization' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add organization' });
    await userEvent.type(within(dialog).getByLabelText(/^Name/), 'Cedar Labs');
    await userEvent.type(within(dialog).getByLabelText('Website'), 'cedar.example');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(api.calls.find((c) => c.method === 'POST')!.body).toEqual({
      name: 'Cedar Labs',
      website: 'cedar.example',
      industry: null,
      notes: null,
    });
  });

  it('edits an organization from its row', async () => {
    const api = mockApi({
      'GET /organizations': page([acme]),
      'GET /organizations/1': makeOrganization(),
      'GET /meta': META,
      'PATCH /organizations/1': makeOrganization({ name: 'Acme Logistics' }),
    });
    show();
    await screen.findByRole('table');
    await userEvent.click(screen.getByRole('button', { name: 'Edit Acme Freight' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit organization' });
    const name = await within(dialog).findByLabelText(/^Name/);
    await waitFor(() => expect(name).toHaveValue('Acme Freight'));
    expect(within(dialog).getByLabelText('Industry')).toHaveValue('Logistics');
    await userEvent.clear(name);
    await userEvent.type(name, 'Acme Logistics');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(api.calls.some((c) => c.method === 'PATCH')).toBe(true));
    expect(api.calls.find((c) => c.method === 'PATCH')!.body).toMatchObject({
      name: 'Acme Logistics',
      notes: 'Met at the trade show.',
    });
  });

  it('shows the server field errors on the form', async () => {
    mockApi({
      'GET /organizations': page([acme]),
      'GET /meta': META,
      'POST /organizations': () => {
        throw [422, { detail: 'Invalid', errors: { name: 'That name is taken.' } }];
      },
    });
    show();
    await screen.findByRole('table');
    await userEvent.click(screen.getByRole('button', { name: 'Add organization' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/^Name/), 'Acme Freight');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await within(dialog).findByText('That name is taken.')).toBeVisible();
  });

  it('asks before deleting, with what else will go', async () => {
    const api = mockApi({
      'GET /organizations': page([acme]),
      'GET /organizations/1/delete-impact': { contacts: 2, deals: 1, activities: 3 },
      'DELETE /organizations/1': undefined,
    });
    show();
    await screen.findByRole('table');
    await userEvent.click(screen.getByRole('button', { name: 'Delete Acme Freight' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Acme Freight?' });
    expect(
      await within(dialog).findByText('Its 2 contacts will be kept, with no organization.'),
    ).toBeVisible();
    expect(
      within(dialog).getByText('Its 1 deal will be deleted, with 3 activities linked only to it.'),
    ).toBeVisible();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(api.calls.some((c) => c.method === 'DELETE')).toBe(true);
  });

  it('keeps the organization when the delete is cancelled', async () => {
    const api = mockApi({
      'GET /organizations': page([acme]),
      'GET /organizations/1/delete-impact': { contacts: 0, deals: 0, activities: 0 },
    });
    show();
    await screen.findByRole('table');
    await userEvent.click(screen.getByRole('button', { name: 'Delete Acme Freight' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(await within(dialog).findByText("This can't be undone.")).toBeVisible();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(api.calls.some((c) => c.method === 'DELETE')).toBe(false);
  });
});
