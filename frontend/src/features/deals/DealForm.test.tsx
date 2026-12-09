import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { META } from '../../test/meta';
import { mockApi, renderWithProviders } from '../../test/render';
import { setToday } from '../../test/setup';
import { DealForm } from './DealForm';

const acme = { id: 1, name: 'Acme' };

let api: ReturnType<typeof mockApi>;

beforeEach(() => {
  setToday('2026-06-15T10:00:00');
  api = mockApi({
    'GET /meta': META,
    'GET /search-options/organizations': [acme],
    'GET /search-options/contacts': [],
    'POST /deals': (_url: URL, init?: RequestInit) => ({
      id: 9,
      ...JSON.parse(String(init?.body)),
    }),
  });
});

afterEach(() => vi.unstubAllGlobals());

function open(initial?: Parameters<typeof DealForm>[0]['initial']) {
  renderWithProviders(<DealForm open initial={initial} onClose={() => {}} />);
}

const probability = () => screen.getByLabelText('Probability of close');
const stage = () => screen.getByLabelText(/^Stage/);
const closeDate = () => screen.getByLabelText(/^Close date/);

describe('DealForm', () => {
  it('fills the probability from the stage, and resets it when the stage changes', async () => {
    open();
    await waitFor(() => expect(probability()).toHaveValue('10'));
    await userEvent.selectOptions(stage(), 'proposal');
    expect(probability()).toHaveValue('50');
  });

  it('sets today as the close date for Won or Lost', async () => {
    open();
    expect(closeDate()).toHaveValue('2026-07-15');
    await userEvent.selectOptions(stage(), 'won');
    expect(closeDate()).toHaveValue('2026-06-15');
    expect(probability()).toHaveValue('100');
    await userEvent.clear(closeDate());
    await userEvent.type(closeDate(), '2026-06-01');
    await userEvent.selectOptions(stage(), 'lost');
    expect(closeDate()).toHaveValue('2026-06-15');
  });

  it('keeps a hand-set probability until the stage changes', async () => {
    open({ stage: 'qualified' });
    await waitFor(() => expect(probability()).toHaveValue('25'));
    await userEvent.clear(probability());
    await userEvent.type(probability(), '33');
    await userEvent.type(screen.getByLabelText(/^Name/), 'Fleet tracking');
    expect(probability()).toHaveValue('33');
    await userEvent.selectOptions(stage(), 'negotiation');
    expect(probability()).toHaveValue('75');
  });

  it('shows errors under the required fields on Save', async () => {
    open();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a name.')).toBeVisible();
    expect(screen.getByText('Choose an organization.')).toBeVisible();
    expect(screen.getByText('Enter a whole number of dollars, 0 or more.')).toBeVisible();
    expect(api.calls.some((c) => c.method === 'POST')).toBe(false);
  });

  it.each(['12.5', '-5', 'lots'])('refuses %s as a value', async (value) => {
    open({ organization: acme });
    await userEvent.type(screen.getByLabelText(/^Name/), 'Deal');
    await userEvent.type(screen.getByLabelText(/^Value/), value);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a whole number of dollars, 0 or more.')).toBeVisible();
  });

  it('saves whole dollars as cents, with 0 allowed', async () => {
    open({ organization: acme, stage: 'proposal' });
    await userEvent.type(screen.getByLabelText(/^Name/), 'Claims workflow');
    await userEvent.type(screen.getByLabelText(/^Value/), '0');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(api.calls.some((c) => c.method === 'POST')).toBe(true));
    expect(api.calls.find((c) => c.method === 'POST')!.body).toEqual({
      name: 'Claims workflow',
      organization_id: 1,
      contact_id: null,
      stage: 'proposal',
      value_cents: 0,
      probability: 50,
      close_date: '2026-07-15',
    });
  });

  it('shows the server field errors under the fields', async () => {
    api = mockApi({
      'GET /meta': META,
      'POST /deals': () => {
        throw [
          422,
          {
            detail: 'Check the fields marked below.',
            errors: { organization_id: 'Choose an organization that exists.' },
          },
        ];
      },
    });
    open({ organization: acme });
    await userEvent.type(screen.getByLabelText(/^Name/), 'Deal');
    await userEvent.type(screen.getByLabelText(/^Value/), '500');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Choose an organization that exists.')).toBeVisible();
  });
});
