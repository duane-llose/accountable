import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { META } from '../test/meta';
import { mockApi, testQueryClient } from '../test/render';
import { createRouter, routes } from './router';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const EMPTY_PAGE = { items: [], total: 0, page: 1, page_size: 25 };

function renderAt(path: string) {
  mockApi({
    'GET /meta': META,
    'GET /organizations': EMPTY_PAGE,
    'GET /contacts': EMPTY_PAGE,
    'GET /deals': EMPTY_PAGE,
  });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={testQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

describe('the app shell', () => {
  it('shows the sections in the sidebar, with the version', async () => {
    renderAt('/organizations');
    const nav = screen.getByRole('navigation', { name: 'Sections' });
    expect(nav).toBeVisible();
    for (const [name, href] of [
      ['Dashboard', '/'],
      ['Organizations', '/organizations'],
      ['Contacts', '/contacts'],
      ['Deals', '/deals'],
      ['Pipeline', '/pipeline'],
    ]) {
      expect(screen.getByRole('link', { name })).toHaveAttribute('href', href);
    }
    expect(screen.getByRole('link', { name: 'Organizations' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(await screen.findByText('Local data · v0.1.0')).toBeVisible();
  });

  it('moves between sections from the sidebar', async () => {
    const router = renderAt('/organizations');
    await userEvent.click(screen.getByRole('link', { name: 'Contacts' }));
    expect(router.state.location.pathname).toBe('/contacts');
    expect(await screen.findByRole('heading', { level: 1, name: 'Contacts' })).toBeVisible();
  });

  it('shows Page not found inside the app for an unknown address', () => {
    renderAt('/nowhere');
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeVisible();
    expect(screen.getByRole('navigation', { name: 'Sections' })).toBeVisible();
  });
});

describe('createRouter', () => {
  it("starts at the browser's address", () => {
    window.history.pushState({}, '', '/pipeline');
    expect(createRouter().state.location.pathname).toBe('/pipeline');
    window.history.pushState({}, '', '/');
  });
});

describe('RouteError', () => {
  it('Reload reloads the page', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    const Broken = (): never => {
      throw new Error('boom');
    };
    const router = createMemoryRouter([
      { path: '/', element: <Broken />, errorElement: routes[0].errorElement },
    ]);
    render(<RouterProvider router={router} />);
    await userEvent.click(screen.getByRole('button', { name: 'Reload' }));
    expect(reload).toHaveBeenCalled();
  });
});
