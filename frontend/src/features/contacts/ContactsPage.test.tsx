import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { META } from '../../test/meta';
import { mockApi } from '../../test/render';
import { makeContact, makeContactRow, page, renderRoutes } from '../../test/records';
import { ContactsPage } from './ContactsPage';

afterEach(() => vi.unstubAllGlobals());

const nadia = makeContactRow();
const tom = makeContactRow({
  id: 4,
  name: 'Tom Okafor',
  first_name: 'Tom',
  last_name: 'Okafor',
  organization: null,
  job_title: null,
  status: 'lead',
  email: null,
  phone: null,
});

function show(path = '/contacts') {
  return renderRoutes(path, { '/contacts': <ContactsPage /> });
}

function lastList(api: ReturnType<typeof mockApi>) {
  return api.calls.filter((c) => c.method === 'GET' && c.url.pathname === '/api/contacts').at(-1)!
    .url.searchParams;
}

describe('ContactsPage', () => {
  it('lists contacts with their organization, status and contact details', async () => {
    mockApi({ 'GET /contacts': page([nadia, tom]) });
    show();
    const table = await screen.findByRole('table', { name: 'Contacts' });
    expect(screen.getByText('2 contacts')).toBeVisible();
    const [, first, second] = within(table).getAllByRole('row');
    expect(within(first).getByRole('link', { name: 'Acme Freight' })).toHaveAttribute(
      'href',
      '/organizations/1',
    );
    expect(within(first).getByRole('link', { name: 'nadia@acme.example' })).toHaveAttribute(
      'href',
      'mailto:nadia@acme.example',
    );
    expect(within(first).getByText('555-0100')).toBeVisible();
    expect(within(first).getByText('Customer')).toBeVisible();
    expect(within(second).getByText('No organization')).toBeVisible();
  });

  it('filters by status and keeps the filter in the address', async () => {
    const api = mockApi({
      'GET /contacts': (url: URL) =>
        url.searchParams.get('status') === 'lead' ? page([tom]) : page([nadia, tom]),
    });
    show();
    await screen.findByRole('table');
    await userEvent.click(screen.getByRole('radio', { name: 'Lead' }));
    await waitFor(() => expect(screen.getByText('1 contact')).toBeVisible());
    expect(lastList(api).get('status')).toBe('lead');
    expect(screen.getByRole('status', { name: 'Location' })).toHaveTextContent(
      '/contacts?status=lead',
    );

    await userEvent.click(screen.getByRole('radio', { name: 'All' }));
    await waitFor(() => expect(screen.getByText('2 contacts')).toBeVisible());
    expect(lastList(api).get('status')).toBeNull();
  });

  it('says when no contacts match', async () => {
    mockApi({ 'GET /contacts': page([]) });
    show('/contacts?status=qualified');
    expect(await screen.findByText('No contacts match this search.')).toBeVisible();
    expect(screen.getByRole('radio', { name: 'Qualified' })).toBeChecked();
  });

  it('sorts by a heading', async () => {
    const api = mockApi({ 'GET /contacts': page([nadia, tom]) });
    show();
    await screen.findByRole('table');
    await userEvent.click(screen.getByRole('button', { name: /Email/ }));
    await waitFor(() => expect(lastList(api).get('sort')).toBe('email'));
  });

  it('offers to add the first contact when there are none', async () => {
    mockApi({ 'GET /contacts': page([]), 'GET /meta': META });
    show();
    expect(await screen.findByText('No contacts yet.')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Add a contact' }));
    expect(await screen.findByRole('dialog', { name: 'Add contact' })).toBeVisible();
  });

  it('shows an error when the list fails to load', async () => {
    mockApi({
      'GET /contacts': () => {
        throw [500, { detail: 'Boom' }];
      },
    });
    show();
    expect(await screen.findByText("Couldn't load the contacts.")).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText("Couldn't load the contacts.")).toBeVisible();
  });

  it('opens the add and edit forms', async () => {
    mockApi({
      'GET /contacts': page([nadia]),
      'GET /contacts/3': makeContact(),
      'GET /meta': META,
    });
    show();
    await screen.findByRole('table');
    await userEvent.click(screen.getByRole('button', { name: 'Add contact' }));
    let dialog = await screen.findByRole('dialog', { name: 'Add contact' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await userEvent.click(screen.getByRole('button', { name: 'Edit Nadia Kerr' }));
    dialog = await screen.findByRole('dialog', { name: 'Edit contact' });
    await waitFor(() => expect(within(dialog).getByLabelText(/^First name/)).toHaveValue('Nadia'));
  });

  it('deletes a contact after asking', async () => {
    const api = mockApi({
      'GET /contacts': page([nadia]),
      'GET /contacts/3/delete-impact': { contacts: 0, deals: 2, activities: 1 },
      'DELETE /contacts/3': undefined,
    });
    show();
    await screen.findByRole('table');
    await userEvent.click(screen.getByRole('button', { name: 'Delete Nadia Kerr' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Nadia Kerr?' });
    expect(
      await within(dialog).findByText('Their 2 deals will be kept, with no main contact.'),
    ).toBeVisible();
    expect(
      within(dialog).getByText('1 activity linked only to them will be deleted.'),
    ).toBeVisible();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(api.calls.some((c) => c.method === 'DELETE')).toBe(true);
  });

  it('closes the dialog when the delete is cancelled', async () => {
    mockApi({
      'GET /contacts': page([nadia]),
      'GET /contacts/3/delete-impact': { contacts: 0, deals: 0, activities: 0 },
    });
    show();
    await screen.findByRole('table');
    await userEvent.click(screen.getByRole('button', { name: 'Delete Nadia Kerr' }));
    const dialog = await screen.findByRole('alertdialog');
    await within(dialog).findByText("This can't be undone.");
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  });

  it('moves to the next page', async () => {
    const api = mockApi({ 'GET /contacts': page([nadia], 75) });
    show();
    await userEvent.click(await screen.findByRole('button', { name: 'Next page' }));
    await waitFor(() => expect(lastList(api).get('page')).toBe('2'));
  });

  it('searches', async () => {
    const api = mockApi({ 'GET /contacts': page([nadia]) });
    show();
    await screen.findByRole('table');
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search contacts' }), 'kerr');
    await waitFor(() => expect(lastList(api).get('search')).toBe('kerr'));
  });
});
