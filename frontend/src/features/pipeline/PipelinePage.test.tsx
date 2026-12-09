import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { META } from '../../test/meta';
import { mockApi, testQueryClient } from '../../test/render';
import { boardDeal, boardOf } from '../../test/board';
import { PipelinePage } from './PipelinePage';

afterEach(() => vi.unstubAllGlobals());

const BOARD = boardOf([
  boardDeal(1, 'new', { name: 'Fleet tracking', value_cents: 1_250_000 }),
  boardDeal(2, 'new', { name: 'Depot scanners' }),
  boardDeal(3, 'qualified', { name: 'Route planner', contact: null, late: true }),
  boardDeal(4, 'won', { name: 'Old renewal' }),
]);

function renderPage(routes: Record<string, unknown> = {}) {
  const api = mockApi({ 'GET /meta': META, 'GET /pipeline': BOARD, ...routes });
  render(
    <QueryClientProvider client={testQueryClient()}>
      <MemoryRouter initialEntries={['/pipeline']}>
        <Routes>
          <Route path="/pipeline" element={<PipelinePage />} />
          <Route path="/deals/:id" element={<p>Deal page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return api;
}

const column = (label: string) => screen.getByRole('region', { name: `${label} column` });

describe('PipelinePage', () => {
  it('shows the open pipeline and each column with its totals', async () => {
    renderPage();
    const open = await screen.findByRole('region', { name: 'Open pipeline' });
    expect(within(open).getByTestId('open-count')).toHaveTextContent('3');
    expect(within(open).getByTestId('open-value')).toHaveTextContent('$32,500');

    const newColumn = column('New');
    expect(within(newColumn).getByTestId('column-count')).toHaveTextContent('2 deals');
    expect(within(newColumn).getByTestId('column-value')).toHaveTextContent('$22,500');
    expect(within(newColumn).getByTestId('column-expected')).toHaveTextContent('Expected');

    expect(within(column('Won')).getByTestId('column-expected')).toHaveTextContent('Closed value');
    expect(within(column('Lost')).getByTestId('column-expected')).toHaveTextContent('Not counted');
    expect(within(column('Lost')).getByRole('link', { name: 'See all in Deals' })).toHaveAttribute(
      'href',
      '/deals?state=lost',
    );
    expect(within(column('Won')).getByText(/Closed in the last 90 days/)).toBeVisible();
  });

  it('shows each card with its figures, contact and Late badge', async () => {
    renderPage();
    const fleet = await screen.findByRole('button', { name: /^Fleet tracking, Acme, \$12,500/ });
    expect(fleet).toHaveAccessibleName(/Nadia Kerr$/);
    expect(within(fleet).getByText('NK')).toBeInTheDocument();

    const late = screen.getByRole('button', { name: /^Route planner/ });
    expect(late).toHaveAccessibleName(/, late$/);
    expect(within(late).getByText('No main contact')).toBeVisible();
    expect(within(late).getByText('Late')).toBeVisible();
  });

  it('opens a deal when its card is clicked', async () => {
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: /^Fleet tracking/ }));
    expect(await screen.findByText('Deal page')).toBeVisible();
  });

  it('opens a deal when Enter is pressed on its card', async () => {
    renderPage();
    (await screen.findByRole('button', { name: /^Depot scanners/ })).focus();
    await userEvent.keyboard('{Enter}');
    expect(await screen.findByText('Deal page')).toBeVisible();
  });

  it("Add deal in a column starts a deal at that column's stage", async () => {
    renderPage({ 'GET /search-options/organizations': [], 'GET /search-options/contacts': [] });
    await screen.findByRole('region', { name: 'Open pipeline' });
    await userEvent.click(within(column('Proposal')).getByRole('button', { name: /Add deal/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Add deal' });
    expect(await within(dialog).findByRole('combobox', { name: /Stage/ })).toHaveValue('proposal');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('Add deal in the header starts a new deal', async () => {
    renderPage({ 'GET /search-options/organizations': [], 'GET /search-options/contacts': [] });
    await screen.findByRole('region', { name: 'Open pipeline' });
    await userEvent.click(screen.getAllByRole('button', { name: 'Add deal' })[0]);
    const dialog = await screen.findByRole('dialog', { name: 'Add deal' });
    expect(await within(dialog).findByRole('combobox', { name: /Stage/ })).toHaveValue('new');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it("says when the pipeline can't load, and Retry loads it", async () => {
    let fail = true;
    renderPage({
      'GET /pipeline': () => {
        if (fail) throw [500, { detail: 'Boom.' }];
        return BOARD;
      },
    });
    expect(
      await screen.findByRole('heading', { name: "Couldn't load the pipeline." }),
    ).toBeVisible();
    fail = false;
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('region', { name: 'Open pipeline' })).toBeVisible();
  });
});
