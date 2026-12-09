import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { META } from '../../test/meta';
import { mockApi, renderWithProviders } from '../../test/render';
import { DashboardPage } from './DashboardPage';
import { dashboard } from '../../test/dashboardData';

afterEach(() => vi.unstubAllGlobals());

const noFollowUps = {
  overdue: { count: 0, items: [] },
  today: { count: 0, items: [] },
  upcoming: { count: 0, items: [] },
};

describe('DashboardPage', () => {
  it('shows placeholders, then every panel for the day', async () => {
    mockApi({ 'GET /dashboard': dashboard(), 'GET /follow-ups': noFollowUps, 'GET /meta': META });
    const { container } = renderWithProviders(<DashboardPage />);
    expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument();

    expect(await screen.findByRole('region', { name: 'Open pipeline' })).toBeInTheDocument();
    expect(screen.getByText('Monday, June 15, 2026')).toBeInTheDocument();
    for (const title of [
      'Revenue won by month',
      'Deals won by month',
      'Open pipeline by stage',
      'Sales funnel',
      'Follow-ups',
      'Recent activity',
    ]) {
      expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
    }
  });

  it('offers a retry when the dashboard fails to load', async () => {
    let fail = true;
    mockApi({
      'GET /dashboard': () => {
        if (fail) throw [500, { detail: 'Boom.' }];
        return dashboard();
      },
      'GET /follow-ups': noFollowUps,
    });
    renderWithProviders(<DashboardPage />);

    expect(
      await screen.findByRole('heading', { name: "Couldn't load the dashboard." }),
    ).toBeInTheDocument();
    fail = false;
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('region', { name: 'Open pipeline' })).toBeInTheDocument();
  });

  it('opens the deal form from Add deal', async () => {
    mockApi({ 'GET /dashboard': dashboard(), 'GET /follow-ups': noFollowUps, 'GET /meta': META });
    renderWithProviders(<DashboardPage />);

    await userEvent.click(screen.getByRole('button', { name: 'Add deal' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
