import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { META } from '../../test/meta';
import { mockApi } from '../../test/render';
import { emptyTimeline, makeDeal, makeOrganization, renderRoutes } from '../../test/records';
import { OrganizationPage } from './OrganizationPage';

afterEach(() => vi.unstubAllGlobals());

function show(path = '/organizations/1') {
  return renderRoutes(path, { '/organizations/:id': <OrganizationPage /> });
}

const common = {
  'GET /meta': META,
  'GET /organizations/1/timeline': emptyTimeline,
};

describe('OrganizationPage', () => {
  it('shows the details, contacts and deals', async () => {
    mockApi({ ...common, 'GET /organizations/1': makeOrganization() });
    show();
    expect(await screen.findByRole('heading', { name: 'Acme Freight', level: 1 })).toBeVisible();
    expect(screen.getByText('2 contacts')).toBeVisible();
    expect(screen.getByRole('link', { name: 'acme.example' })).toHaveAttribute(
      'href',
      'https://acme.example/',
    );
    expect(screen.getByText('Met at the trade show.')).toBeVisible();

    const contacts = screen.getByRole('list', { name: 'Contacts' });
    expect(within(contacts).getByRole('link', { name: 'Nadia Kerr' })).toHaveAttribute(
      'href',
      '/contacts/3',
    );
    expect(within(contacts).getByText('Head of Operations')).toBeVisible();

    const deals = screen.getByRole('list', { name: 'Deals' });
    expect(within(deals).getByRole('link', { name: 'Fleet tracking' })).toHaveAttribute(
      'href',
      '/deals/7',
    );
    expect(within(deals).getByText('Proposal')).toBeVisible();
    expect(await screen.findByText('Nothing logged for this organization yet.')).toBeVisible();
  });

  it('says when there are no contacts or deals, and leaves blank details empty', async () => {
    mockApi({
      ...common,
      'GET /organizations/1': makeOrganization({
        website: null,
        notes: null,
        contacts: [],
        deals: [],
      }),
    });
    show();
    expect(await screen.findByText('No contacts yet.')).toBeVisible();
    expect(screen.getByText('No deals yet.')).toBeVisible();
    expect(screen.getAllByText('None')).toHaveLength(2);
  });

  it('describes a contact by email, or says it has no job title, and a deal with no contact', async () => {
    const base = makeOrganization().contacts[0];
    mockApi({
      ...common,
      'GET /organizations/1': makeOrganization({
        contacts: [
          { ...base, job_title: null },
          { ...base, id: 4, name: 'Tom Okafor', job_title: null, email: null },
        ],
        deals: [makeDeal({ contact: null })],
      }),
    });
    show();
    expect(await screen.findByText('nadia@acme.example')).toBeVisible();
    expect(screen.getByText('No job title')).toBeVisible();
    expect(screen.getByText('No main contact')).toBeVisible();
  });

  it('shows a loading state, then the error when the organization is missing', async () => {
    mockApi({
      'GET /organizations/1': () => {
        throw [404, { detail: 'Organization not found.' }];
      },
    });
    show();
    expect(screen.getAllByRole('status', { name: 'Loading' }).length).toBeGreaterThan(0);
    expect(await screen.findByText('Organization not found.')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Organizations' })).toHaveAttribute(
      'href',
      '/organizations',
    );
  });

  it('retries after a failed load', async () => {
    let fail = true;
    mockApi({
      ...common,
      'GET /organizations/1': () => {
        if (fail) throw [500, { detail: 'Boom' }];
        return makeOrganization();
      },
    });
    show();
    expect(await screen.findByText("Couldn't load the organization.")).toBeVisible();
    fail = false;
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('heading', { name: 'Acme Freight', level: 1 })).toBeVisible();
  });

  it('opens the edit form with the organization filled in', async () => {
    mockApi({ ...common, 'GET /organizations/1': makeOrganization() });
    show();
    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit organization' });
    await waitFor(() => expect(within(dialog).getByLabelText(/^Name/)).toHaveValue('Acme Freight'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('adds a contact and a deal at this organization', async () => {
    mockApi({ ...common, 'GET /organizations/1': makeOrganization() });
    show();
    await userEvent.click(await screen.findByRole('button', { name: 'Add contact' }));
    let dialog = await screen.findByRole('dialog', { name: 'Add contact' });
    expect(within(dialog).getByRole('combobox', { name: 'Organization' })).toHaveTextContent(
      'Acme Freight',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await userEvent.click(screen.getByRole('button', { name: 'Add deal' }));
    dialog = await screen.findByRole('dialog', { name: 'Add deal' });
    expect(within(dialog).getByRole('combobox', { name: /Organization/ })).toHaveTextContent(
      'Acme Freight',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('goes back to the list after deleting', async () => {
    const api = mockApi({
      ...common,
      'GET /organizations/1': makeOrganization(),
      'GET /organizations/1/delete-impact': { contacts: 1, deals: 0, activities: 0 },
      'DELETE /organizations/1': undefined,
    });
    show();
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Acme Freight?' });
    expect(
      await within(dialog).findByText('Its 1 contact will be kept, with no organization.'),
    ).toBeVisible();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Somewhere else')).toBeVisible();
    expect(screen.getByRole('status', { name: 'Location' })).toHaveTextContent('/organizations');
    expect(api.calls.some((c) => c.method === 'DELETE')).toBe(true);
  });

  it('stays on the page when the delete is cancelled', async () => {
    mockApi({
      ...common,
      'GET /organizations/1': makeOrganization(),
      'GET /organizations/1/delete-impact': { contacts: 0, deals: 0, activities: 0 },
    });
    show();
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('alertdialog');
    await within(dialog).findByText("This can't be undone.");
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(screen.getByRole('heading', { name: 'Acme Freight', level: 1 })).toBeVisible();
  });
});
