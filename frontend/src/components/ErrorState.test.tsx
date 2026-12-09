import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError, NETWORK_MESSAGE } from '../api/client';
import { renderWithProviders } from '../test/render';
import { ErrorState } from './ErrorState';
import { PageErrorBoundary } from './PageErrorBoundary';

describe('ErrorState', () => {
  it('shows "not found" with a link back for a 404', () => {
    renderWithProviders(
      <ErrorState
        error={new ApiError(404, 'Deal not found.')}
        back={{ to: '/deals', label: 'Back to Deals' }}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Deal not found.' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Back to Deals' })).toHaveAttribute('href', '/deals');
  });

  it('shows "couldn\'t load" with Retry for other failures', async () => {
    const retry = vi.fn();
    renderWithProviders(
      <ErrorState error={new ApiError(0, NETWORK_MESSAGE)} what="the deal" onRetry={retry} />,
    );
    expect(screen.getByRole('heading', { name: "Couldn't load the deal." })).toBeVisible();
    expect(screen.getByText(NETWORK_MESSAGE)).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(retry).toHaveBeenCalled();
  });

  it('shows ErrorState, not a blank screen, when a page throws while rendering', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'info').mockImplementation(() => {});
    let broken = true;
    function Page() {
      if (broken) throw new Error('boom');
      return <p>Page content</p>;
    }
    renderWithProviders(
      <PageErrorBoundary>
        <Page />
      </PageErrorBoundary>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't load this page.");
    broken = false;
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(screen.getByText('Page content')).toBeVisible();
    quiet.mockRestore();
  });
});
