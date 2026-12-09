import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockApi, renderWithProviders } from '../../test/render';
import { makeDeal } from '../../test/records';
import { StageControl } from './StageControl';

afterEach(() => vi.unstubAllGlobals());

describe('StageControl', () => {
  it('shows the current stage among all six', () => {
    mockApi({});
    renderWithProviders(<StageControl deal={makeDeal()} />);
    expect(screen.getByText('Move to')).toBeVisible();
    expect(screen.getAllByRole('radio')).toHaveLength(6);
    expect(screen.getByRole('radio', { name: 'Proposal' })).toBeChecked();
  });

  it('moves the deal to the stage picked', async () => {
    const api = mockApi({ 'POST /deals/7/move': makeDeal({ stage: 'won' }) });
    renderWithProviders(<StageControl deal={makeDeal()} />);
    await userEvent.click(screen.getByRole('radio', { name: 'Won' }));
    await waitFor(() => expect(api.calls.some((c) => c.method === 'POST')).toBe(true));
    expect(api.calls.find((c) => c.method === 'POST')!.body).toEqual({ stage: 'won' });
  });

  it('does nothing when the current stage is picked again', async () => {
    const api = mockApi({});
    renderWithProviders(<StageControl deal={makeDeal()} />);
    await userEvent.click(screen.getByRole('radio', { name: 'Proposal' }));
    expect(api.calls).toHaveLength(0);
    expect(screen.getByRole('radio', { name: 'Proposal' })).toBeChecked();
  });
});
