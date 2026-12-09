import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { META } from '../../test/meta';
import { mockApi, renderWithProviders } from '../../test/render';
import { ContactForm } from './ContactForm';

let api: ReturnType<typeof mockApi>;

beforeEach(() => {
  api = mockApi({
    'GET /meta': META,
    'GET /search-options/organizations': [{ id: 4, name: 'Larchmont Freight' }],
    'POST /contacts': (_url: URL, init?: RequestInit) => ({
      id: 1,
      ...JSON.parse(String(init?.body)),
    }),
  });
});

afterEach(() => vi.unstubAllGlobals());

describe('ContactForm', () => {
  it('requires first and last names', async () => {
    renderWithProviders(<ContactForm open onClose={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a first name.')).toBeVisible();
    expect(screen.getByText('Enter a last name.')).toBeVisible();
    expect(api.calls.some((c) => c.method === 'POST')).toBe(false);
  });

  it('checks the email when one is given', async () => {
    renderWithProviders(<ContactForm open onClose={() => {}} />);
    await userEvent.type(screen.getByLabelText(/^First name/), 'Nadia');
    await userEvent.type(screen.getByLabelText(/^Last name/), 'Kerr');
    await userEvent.type(screen.getByLabelText('Email'), 'not-an-email');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a valid email address.')).toBeVisible();
  });

  it('is a lead by default, with no organization', async () => {
    renderWithProviders(<ContactForm open onClose={() => {}} />);
    expect(screen.getByLabelText(/^Status/)).toHaveValue('lead');
    await userEvent.type(screen.getByLabelText(/^First name/), 'Nadia');
    await userEvent.type(screen.getByLabelText(/^Last name/), 'Kerr');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(api.calls.some((c) => c.method === 'POST')).toBe(true));
    expect(api.calls.find((c) => c.method === 'POST')!.body).toEqual({
      first_name: 'Nadia',
      last_name: 'Kerr',
      email: null,
      phone: null,
      job_title: null,
      organization_id: null,
      status: 'lead',
    });
  });

  it('starts with the organization picked when opened from an organization', async () => {
    renderWithProviders(
      <ContactForm open organization={{ id: 4, name: 'Larchmont Freight' }} onClose={() => {}} />,
    );
    expect(screen.getByRole('combobox', { name: 'Organization' })).toHaveTextContent(
      'Larchmont Freight',
    );
    await userEvent.type(screen.getByLabelText(/^First name/), 'Tom');
    await userEvent.type(screen.getByLabelText(/^Last name/), 'Okafor');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(api.calls.some((c) => c.method === 'POST')).toBe(true));
    expect(api.calls.find((c) => c.method === 'POST')!.body).toMatchObject({ organization_id: 4 });
  });
});
