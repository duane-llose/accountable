import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, NETWORK_MESSAGE, api, withQuery } from './client';

function respond(status: number, body: unknown) {
  return vi.fn().mockResolvedValue(
    new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('api client', () => {
  it('returns the parsed body', async () => {
    vi.stubGlobal('fetch', respond(200, { version: '0.1.0' }));
    await expect(api.get('/meta')).resolves.toEqual({ version: '0.1.0' });
  });

  it('turns a 422 into field errors', async () => {
    vi.stubGlobal(
      'fetch',
      respond(422, {
        detail: 'Check the fields marked below.',
        errors: { name: 'This field is required.' },
      }),
    );
    const error = await api.post('/organizations', {}).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(422);
    expect((error as ApiError).fieldErrors).toEqual({ name: 'This field is required.' });
  });

  it('turns a network failure into the "couldn\'t reach" message', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const error = (await api.get('/meta').catch((e: unknown) => e)) as ApiError;
    expect(error.message).toBe(NETWORK_MESSAGE);
    expect(error.isNetwork).toBe(true);
  });

  it('treats a proxy error as the server being unreachable', async () => {
    vi.stubGlobal('fetch', respond(502, undefined));
    const error = (await api.get('/meta').catch((e: unknown) => e)) as ApiError;
    expect(error.message).toBe(NETWORK_MESSAGE);
  });

  it('keeps the detail of a 404', async () => {
    vi.stubGlobal('fetch', respond(404, { detail: 'Deal not found.' }));
    const error = (await api.get('/deals/9').catch((e: unknown) => e)) as ApiError;
    expect(error.isNotFound).toBe(true);
    expect(error.message).toBe('Deal not found.');
  });

  it('builds query strings without empty values', () => {
    expect(withQuery('/deals', { search: 'acme', page: 2, state: '', sort: undefined })).toBe(
      '/deals?search=acme&page=2',
    );
  });
});
