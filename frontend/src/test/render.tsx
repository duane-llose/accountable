import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { vi } from 'vitest';

export function testQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
  });
}

/** Renders with a fresh QueryClient and a router at `path`. */
export function renderWithProviders(ui: ReactElement, { path = '/', route = '*' } = {}) {
  const queryClient = testQueryClient();
  const result = render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={route} element={ui} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...result, queryClient };
}

type Handler = (url: URL, init: RequestInit | undefined) => unknown;

/** Stubs fetch with a map of "METHOD /path" to a body or a function that
 * returns one. A thrown `[status, body]` tuple becomes an error response. */
export function mockApi(routes: Record<string, unknown | Handler>) {
  const calls: { method: string; url: URL; body: unknown }[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), 'http://127.0.0.1');
    const method = init?.method ?? 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, url, body });
    const key = `${method} ${url.pathname.replace(/^\/api/, '')}`;
    if (!(key in routes))
      return new Response(JSON.stringify({ detail: 'Not found.' }), { status: 404 });
    const route = routes[key];
    try {
      const result = typeof route === 'function' ? (route as Handler)(url, init) : route;
      if (result === undefined) return new Response(null, { status: 204 });
      return new Response(JSON.stringify(result), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (error) {
      if (Array.isArray(error)) {
        return new Response(JSON.stringify(error[1]), { status: error[0] });
      }
      throw error;
    }
  });
  vi.stubGlobal('fetch', fetchMock);
  return { calls, fetchMock };
}
