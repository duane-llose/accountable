import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EntityPicker, type PickerOption } from '../components/EntityPicker';
import { mockApi, renderWithProviders } from '../test/render';
import { makeContactPicker, useDealPicker, useOrganizationPicker } from './pickers';

afterEach(() => vi.unstubAllGlobals());

function renderPicker(useOptions: (q: string, open: boolean) => { data?: PickerOption[] }) {
  renderWithProviders(
    <EntityPicker
      value={null}
      onChange={() => {}}
      useOptions={(q, open) => ({ isFetching: false, ...useOptions(q, open) })}
      placeholder="Pick one"
    />,
  );
  return userEvent.click(screen.getByRole('combobox'));
}

describe('pickers', () => {
  it('loads organizations only once the picker opens', async () => {
    const api = mockApi({ 'GET /search-options/organizations': [{ id: 1, name: 'Acme Freight' }] });
    renderWithProviders(
      <EntityPicker
        value={null}
        onChange={() => {}}
        useOptions={useOrganizationPicker}
        placeholder="Pick one"
      />,
    );
    expect(api.calls).toHaveLength(0);
    await userEvent.click(screen.getByRole('combobox'));
    expect(await screen.findByRole('option', { name: 'Acme Freight' })).toBeVisible();
  });

  it('shows each contact with their organization, at the organization given', async () => {
    const api = mockApi({
      'GET /search-options/contacts': [
        { id: 3, name: 'Nadia Kerr', organization: { id: 1, name: 'Acme Freight' } },
        { id: 4, name: 'Tom Okafor', organization: null },
      ],
    });
    await renderPicker(makeContactPicker(1));
    expect(await screen.findByRole('option', { name: /Nadia Kerr/ })).toHaveTextContent(
      'Acme Freight',
    );
    expect(screen.getByRole('option', { name: /Tom Okafor/ })).toHaveTextContent('No organization');
    await waitFor(() => expect(api.calls[0].url.searchParams.get('organization_id')).toBe('1'));
  });

  it('shows each deal with its organization', async () => {
    mockApi({
      'GET /search-options/deals': [
        {
          id: 7,
          name: 'Fleet tracking',
          organization: { id: 1, name: 'Acme Freight' },
          contact: null,
        },
      ],
    });
    await renderPicker(useDealPicker);
    expect(await screen.findByRole('option', { name: /Fleet tracking/ })).toHaveTextContent(
      'Acme Freight',
    );
  });
});
