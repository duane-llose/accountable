import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TimelineEntry } from '../../api/types';
import { mockApi, renderWithProviders } from '../../test/render';
import { setToday } from '../../test/setup';
import { ActivityForm } from './ActivityForm';

let api: ReturnType<typeof mockApi>;

const echo = (_url: URL, init?: RequestInit) => ({
  id: 7,
  kind: 'activity',
  ...JSON.parse(String(init?.body)),
});

beforeEach(() => {
  setToday('2026-06-15T10:00:00');
  api = mockApi({
    'GET /search-options/contacts': [{ id: 3, name: 'Nadia Kerr', organization: null }],
    'GET /search-options/deals': [
      { id: 5, name: 'Claims workflow', organization: { id: 1, name: 'Halberd' } },
    ],
    'POST /activities': echo,
    'PATCH /activities/7': echo,
  });
});

afterEach(() => vi.unstubAllGlobals());

const posted = () => api.calls.find((c) => c.method === 'POST')?.body;

describe('ActivityForm', () => {
  it('needs a description and a contact or a deal', async () => {
    renderWithProviders(<ActivityForm open onClose={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a description.')).toBeVisible();
    expect(screen.getByText('Choose a contact or a deal.')).toBeVisible();
    expect(posted()).toBeUndefined();
  });

  it('is a note that happened now, by default', () => {
    renderWithProviders(<ActivityForm open onClose={() => {}} />);
    expect(screen.getByRole('radio', { name: 'Note' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByLabelText(/^When it happened/)).toHaveValue('2026-06-15T10:00');
    expect(screen.getByLabelText('Follow-up date')).toHaveValue('');
  });

  it('logs from a deal page with the deal and its main contact picked', async () => {
    const onClose = vi.fn();
    renderWithProviders(
      <ActivityForm
        open
        initial={{
          deal: { id: 5, name: 'Claims workflow' },
          contact: { id: 3, name: 'Nadia Kerr' },
        }}
        onClose={onClose}
      />,
    );
    expect(screen.getByRole('combobox', { name: 'Deal' })).toHaveTextContent('Claims workflow');
    expect(screen.getByRole('combobox', { name: 'Contact' })).toHaveTextContent('Nadia Kerr');
    await userEvent.click(screen.getByRole('radio', { name: 'Call' }));
    await userEvent.type(screen.getByLabelText(/^Description/), 'Agreed the pilot scope.');
    await userEvent.type(screen.getByLabelText('Follow-up date'), '2026-06-19');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(posted()).toBeDefined());
    expect(posted()).toEqual({
      type: 'call',
      contact_id: 3,
      deal_id: 5,
      description: 'Agreed the pilot scope.',
      follow_up_date: '2026-06-19',
    });
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it('logs from a contact page with only the contact', async () => {
    renderWithProviders(
      <ActivityForm open initial={{ contact: { id: 3, name: 'Nadia Kerr' } }} onClose={() => {}} />,
    );
    expect(screen.getByRole('combobox', { name: 'Deal' })).toHaveTextContent('Choose a deal');
    await userEvent.type(screen.getByLabelText(/^Description/), 'Met at the trade show.');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(posted()).toMatchObject({
        contact_id: 3,
        deal_id: null,
        type: 'note',
        follow_up_date: null,
      }),
    );
  });

  it('edits an activity with its saved values', async () => {
    const entry = {
      kind: 'activity',
      id: 7,
      type: 'email',
      description: 'Sent the order form.',
      occurred_at: '2026-06-10T14:30:00Z',
      follow_up_date: '2026-06-20',
      follow_up_done: false,
      from_stage: null,
      to_stage: null,
      contact: { id: 3, name: 'Nadia Kerr' },
      deal: null,
      organization: null,
    } as TimelineEntry;
    renderWithProviders(<ActivityForm open entry={entry} onClose={() => {}} />);
    expect(screen.getByRole('dialog', { name: 'Edit activity' })).toBeVisible();
    expect(screen.getByRole('radio', { name: 'Email' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByLabelText(/^Description/)).toHaveValue('Sent the order form.');
    expect(screen.getByLabelText('Follow-up date')).toHaveValue('2026-06-20');
    await userEvent.clear(screen.getByLabelText('Follow-up date'));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(api.calls.some((c) => c.method === 'PATCH')).toBe(true));
    const body = api.calls.find((c) => c.method === 'PATCH')!.body as Record<string, unknown>;
    expect(body).toMatchObject({
      type: 'email',
      contact_id: 3,
      deal_id: null,
      follow_up_date: null,
    });
    // The time wasn't touched, so it isn't sent and the stored time, to the
    // microsecond, stays as it was.
    expect(body).not.toHaveProperty('occurred_at');
  });

  it('sends a time picked by hand', async () => {
    renderWithProviders(
      <ActivityForm open initial={{ contact: { id: 3, name: 'Nadia Kerr' } }} onClose={() => {}} />,
    );
    await userEvent.type(screen.getByLabelText(/^Description/), 'Call from last week.');
    const when = screen.getByLabelText(/^When it happened/);
    await userEvent.clear(when);
    await userEvent.type(when, '2026-06-08T16:45');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(posted()).toMatchObject({ occurred_at: new Date('2026-06-08T16:45').toISOString() }),
    );
  });

  it('shows the server field errors under the fields', async () => {
    api = mockApi({
      'POST /activities': () => {
        throw [
          422,
          {
            detail: 'Check the fields marked below.',
            errors: { deal_id: 'Choose a deal that exists.' },
          },
        ];
      },
    });
    renderWithProviders(
      <ActivityForm open initial={{ deal: { id: 99, name: 'Gone' } }} onClose={() => {}} />,
    );
    await userEvent.type(screen.getByLabelText(/^Description/), 'Note');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Choose a deal that exists.')).toBeVisible();
  });
});
