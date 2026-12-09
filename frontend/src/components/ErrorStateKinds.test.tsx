import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ApiError, NETWORK_MESSAGE } from '../api/client';
import { renderWithProviders } from '../test/render';
import { ErrorState } from './ErrorState';

describe('ErrorState', () => {
  it("says the server can't be reached when the network failed", () => {
    renderWithProviders(<ErrorState error={new ApiError(0, NETWORK_MESSAGE)} what="the deals" />);
    expect(screen.getByRole('heading', { name: "Couldn't load the deals." })).toBeVisible();
    expect(screen.getByText(NETWORK_MESSAGE)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it('shows "not found" without a link when there is nowhere to go back to', () => {
    renderWithProviders(<ErrorState error={new ApiError(404, 'Deal not found.')} />);
    expect(screen.getByRole('heading', { name: 'Deal not found.' })).toBeVisible();
    expect(screen.queryByRole('link')).toBeNull();
  });
});
