/** Direct calls to the test backend, for setting up records and checking
 * what the server holds. */
import { expect, request } from '@playwright/test';
import { BACKEND } from '../fixtures';

async function call<T>(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', path: string, data?: unknown): Promise<T> {
  const context = await request.newContext({ baseURL: BACKEND });
  const response = await context.fetch(`/api${path}`, { method, data });
  expect(response.ok(), `${method} ${path}: ${response.status()} ${await response.text()}`).toBe(true);
  const body = response.status() === 204 ? undefined : await response.json();
  await context.dispose();
  return body as T;
}

export const api = {
  get: <T = any>(path: string) => call<T>('GET', path),
  post: <T = any>(path: string, data: unknown) => call<T>('POST', path, data),
  patch: <T = any>(path: string, data: unknown) => call<T>('PATCH', path, data),
  delete: (path: string) => call<void>('DELETE', path),
  status: async (path: string) => {
    const context = await request.newContext({ baseURL: BACKEND });
    const response = await context.get(`/api${path}`);
    const status = response.status();
    await context.dispose();
    return status;
  },
};
