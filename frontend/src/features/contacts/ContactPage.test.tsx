import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TimelineEntry } from '../../api/types';
import { META } from '../../test/meta';
import { mockApi } from '../../test/render';
import { emptyTimeline, makeContact, renderRoutes } from '../../test/records';
import { ContactPage } from './ContactPage';

afterEach(() => vi.unstubAllGlobals());

function show(path = '/contacts/3') {
  return renderRoutes(path, { '/contacts/:id': <ContactPage /> });
}

const common = { 'GET /meta': META, 'GET /contacts/3/timeline': emptyTimeline };

const call: TimelineEntry = {
  kind: 'activity',
  id: 11,
  type: 'call',
  description: 'Pricing call',
  occurred_at: '2026-06-14T15:00:00Z',
  follow_up_date: null,
  follow_up_done: false,
  from_stage: null,
  to_stage: null,
  contact: { id: 3, name: 'Nadia Kerr' },
  deal: null,
  organization: null,
};

describe('ContactPage', () => {
  it('shows the details and the deals they are the main contact on', async () => {
    mockApi({ ...common, 'GET /contacts/3': makeContact() });
    show();
    expect(await screen.findByRole('heading', { name: 'Nadia Kerr', level: 1 })).toBeVisible();
    expect(screen.getAllByRole('link', { name: 'Acme Freight' })[0]).toHaveAttribute(
      'href',
      '/organizations/1',
    );
    expect(screen.getByRole('link', { name: 'nadia@acme.example' })).toHaveAttribute(
      'href',
      'mailto:nadia@acme.example',
    );
    expect(screen.getByText('555-0100')).toBeVisible();
    const deals = screen.getByRole('list', { name: 'Deals' });
    expect(within(deals).getByRole('link', { name: 'Fleet tracking' })).toHaveAttribute(
      'href',
      '/deals/7',
    );
    expect(await screen.findByText('Nothing logged with this contact yet.')).toBeVisible();
  });

  it('shows a contact with no organization, contact details or deals', async () => {
    mockApi({
      ...common,
      'GET /contacts/3': makeContact({
        organization: null,
        email: null,
        phone: null,
        job_title: null,
        deals: [],
      }),
    });
    show();
    expect(await screen.findByText('Not the main contact on any deal.')).toBeVisible();
    expect(screen.getAllByText('No organization')).toHaveLength(2);
    expect(screen.getAllByText('None')).toHaveLength(3);
  });

  it('says when the contact is missing', async () => {
    mockApi({
      'GET /contacts/3': () => {
        throw [404, { detail: 'Contact not found.' }];
      },
    });
    show();
    expect(await screen.findByText('Contact not found.')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Contacts' })).toHaveAttribute('href', '/contacts');
  });

  it('retries after a failed load', async () => {
    let fail = true;
    mockApi({
      ...common,
      'GET /contacts/3': () => {
        if (fail) throw [500, { detail: 'Boom' }];
        return makeContact();
      },
    });
    show();
    expect(await screen.findByText("Couldn't load the contact.")).toBeVisible();
    fail = false;
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('heading', { name: 'Nadia Kerr', level: 1 })).toBeVisible();
  });

  it('logs an activity with this contact picked', async () => {
    mockApi({ ...common, 'GET /contacts/3': makeContact() });
    show();
    await userEvent.click(await screen.findByRole('button', { name: 'Log activity' }));
    const dialog = await screen.findByRole('dialog', { name: 'Log activity' });
    expect(within(dialog).getByRole('combobox', { name: /Contact/ })).toHaveTextContent(
      'Nadia Kerr',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('edits an activity from the timeline', async () => {
    mockApi({
      ...common,
      'GET /contacts/3': makeContact(),
      'GET /contacts/3/timeline': { items: [call], next_cursor: null },
    });
    show();
    await screen.findByText('Pricing call');
    await userEvent.click(screen.getByRole('button', { name: 'Edit activity' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit activity' });
    expect(within(dialog).getByLabelText(/^Description/)).toHaveValue('Pricing call');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('opens the edit form', async () => {
    mockApi({ ...common, 'GET /contacts/3': makeContact() });
    show();
    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit contact' });
    await waitFor(() => expect(within(dialog).getByLabelText(/^Last name/)).toHaveValue('Kerr'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('goes back to the list after deleting', async () => {
    mockApi({
      ...common,
      'GET /contacts/3': makeContact(),
      'GET /contacts/3/delete-impact': { contacts: 0, deals: 0, activities: 0 },
      'DELETE /contacts/3': undefined,
    });
    show();
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Nadia Kerr?' });
    await within(dialog).findByText("This can't be undone.");
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Somewhere else')).toBeVisible();
    expect(screen.getByRole('status', { name: 'Location' })).toHaveTextContent('/contacts');
  });

  it('stays when the delete is cancelled', async () => {
    mockApi({
      ...common,
      'GET /contacts/3': makeContact(),
      'GET /contacts/3/delete-impact': { contacts: 0, deals: 0, activities: 0 },
    });
    show();
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('alertdialog');
    await within(dialog).findByText("This can't be undone.");
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  });
});
