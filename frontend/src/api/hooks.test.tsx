import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockApi, testQueryClient } from '../test/render';
import { ApiError, NETWORK_MESSAGE } from './client';
import {
  errorMessage,
  useChangeStage,
  useContact,
  useContactOptions,
  useContacts,
  useDashboard,
  useDeal,
  useDealOptions,
  useDeals,
  useDeleteActivity,
  useDeleteImpact,
  useDeleteRecord,
  useFollowUps,
  useMeta,
  useOrganization,
  useOrganizationOptions,
  useSaveActivity,
  useSaveContact,
  useSaveDeal,
  useSaveOrganization,
  useToggleFollowUp,
} from './hooks';
import { keys } from './keys';

let queryClient: QueryClient;

beforeEach(() => {
  queryClient = testQueryClient();
  vi.spyOn(toast, 'success').mockImplementation(() => 1);
  vi.spyOn(toast, 'error').mockImplementation(() => 1);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

function hook<T>(use: () => T) {
  return renderHook(use, { wrapper }).result;
}

/** Puts a query in the cache, to see whether a change marks it stale. */
function cached(key: readonly unknown[]) {
  queryClient.setQueryData(key, { cached: true });
  return () => queryClient.getQueryState(key)!.isInvalidated;
}

describe('queries', () => {
  it('load from their endpoints, with their parameters', async () => {
    const { calls } = mockApi({
      'GET /meta': { version: '1' },
      'GET /contacts': { items: [], total: 0, page: 1, page_size: 25 },
      'GET /deals': { items: [], total: 0, page: 1, page_size: 25 },
      'GET /organizations/4': { id: 4 },
      'GET /contacts/5': { id: 5 },
      'GET /deals/6': { id: 6 },
      'GET /deals/6/delete-impact': { activities: 2 },
      'GET /dashboard': { tiles: {} },
      'GET /follow-ups': { groups: [] },
      'GET /search-options/organizations': [],
      'GET /search-options/contacts': [],
      'GET /search-options/deals': [],
    });
    const results = [
      hook(() => useMeta()),
      hook(() => useContacts({ search: 'kerr', page: 2 })),
      hook(() => useDeals({ state: 'open' })),
      hook(() => useOrganization(4)),
      hook(() => useContact(5)),
      hook(() => useDeal(6)),
      hook(() => useDeleteImpact('deals', 6)),
      hook(() => useDashboard()),
      hook(() => useFollowUps()),
      hook(() => useOrganizationOptions('ac')),
      hook(() => useContactOptions('na', 4)),
      hook(() => useDealOptions('fl')),
    ];
    for (const result of results) await waitFor(() => expect(result.current.isSuccess).toBe(true));

    const urls = calls.map((c) => `${c.url.pathname}${c.url.search}`);
    expect(urls).toEqual(
      expect.arrayContaining([
        '/api/contacts?search=kerr&page=2',
        '/api/deals?state=open',
        '/api/deals/6/delete-impact',
        '/api/search-options/contacts?q=na&organization_id=4',
        '/api/search-options/deals?q=fl',
      ]),
    );
  });

  it('wait for a record to be chosen before loading', () => {
    const { calls } = mockApi({});
    const impact = hook(() => useDeleteImpact('deals', null));
    const deal = hook(() => useDeal(Number.NaN));
    expect(impact.current.fetchStatus).toBe('idle');
    expect(deal.current.fetchStatus).toBe('idle');
    expect(calls).toHaveLength(0);
  });
});

describe('saving records', () => {
  it('adds with POST and edits with PATCH, then refreshes what they affect', async () => {
    const { calls } = mockApi({
      'POST /organizations': { id: 9 },
      'PATCH /contacts/3': { id: 3 },
      'POST /deals': { id: 4 },
    });
    const pipelineStale = cached(keys.pipeline);
    const organization = hook(() => useSaveOrganization());
    const contact = hook(() => useSaveContact());
    const deal = hook(() => useSaveDeal());

    await act(() => organization.current.mutateAsync({ data: { name: 'Acme' } as never }));
    await act(() => contact.current.mutateAsync({ id: 3, data: { email: 'a@b.co' } as never }));
    await act(() => deal.current.mutateAsync({ data: { name: 'Fleet' } as never }));

    expect(calls.map((c) => `${c.method} ${c.url.pathname}`)).toEqual([
      'POST /api/organizations',
      'PATCH /api/contacts/3',
      'POST /api/deals',
    ]);
    expect(toast.success).toHaveBeenCalledWith('Organization saved');
    expect(toast.success).toHaveBeenCalledWith('Contact saved');
    expect(toast.success).toHaveBeenCalledWith('Deal saved');
    expect(pipelineStale()).toBe(true);
  });

  it('shows why a save failed, and still refreshes', async () => {
    mockApi({
      'PATCH /organizations/1': () => {
        throw [422, { detail: 'Invalid.', errors: { name: 'Required.' } }];
      },
      'PATCH /contacts/2': () => {
        throw [404, { detail: 'Contact not found.' }];
      },
      'PATCH /deals/3': () => {
        throw [500, { detail: 'Boom.' }];
      },
    });
    const listStale = cached(keys.list('organizations', {}));
    const organization = hook(() => useSaveOrganization());
    const contact = hook(() => useSaveContact());
    const deal = hook(() => useSaveDeal());

    await act(async () => {
      await organization.current.mutateAsync({ id: 1, data: {} }).catch(() => {});
      await contact.current.mutateAsync({ id: 2, data: {} }).catch(() => {});
      await deal.current.mutateAsync({ id: 3, data: {} }).catch(() => {});
    });

    expect(toast.error).toHaveBeenCalledWith(
      "Couldn't save the organization. Check the fields marked below.",
    );
    expect(toast.error).toHaveBeenCalledWith('Contact not found.');
    expect(toast.error).toHaveBeenCalledWith("Couldn't save the deal.");
    expect(listStale()).toBe(true);
  });
});

describe('useDeleteRecord', () => {
  it('deletes, then refreshes everything but the deleted record itself', async () => {
    mockApi({ 'DELETE /deals/6': undefined });
    const listStale = cached(keys.list('deals', {}));
    const detailStale = cached(keys.detail('deals', 6));
    const timelineStale = cached(keys.timeline('deals', 6));
    const otherStale = cached(keys.detail('deals', 7));
    const impactStale = cached(keys.impact('deals', 7));
    const remove = hook(() => useDeleteRecord('deals'));

    await act(() => remove.current.mutateAsync(6));

    expect(toast.success).toHaveBeenCalledWith('Deal deleted');
    expect(listStale()).toBe(true);
    expect(otherStale()).toBe(true);
    expect(detailStale()).toBe(false);
    expect(timelineStale()).toBe(false);
    expect(impactStale()).toBe(false);
  });

  it("says when it couldn't delete, and refreshes", async () => {
    mockApi({
      'DELETE /contacts/2': () => {
        throw [500, { detail: 'Boom.' }];
      },
    });
    const detailStale = cached(keys.detail('contacts', 2));
    const remove = hook(() => useDeleteRecord('contacts'));

    await act(() => remove.current.mutateAsync(2).catch(() => {}));

    expect(toast.error).toHaveBeenCalledWith("Couldn't delete the contact.");
    expect(detailStale()).toBe(true);
  });
});

describe('activities and stages', () => {
  it('log, edit, delete and tick off activities, refreshing timelines and the dashboard', async () => {
    const { calls } = mockApi({
      'POST /activities': { id: 1 },
      'PATCH /activities/1': { id: 1 },
      'DELETE /activities/1': undefined,
    });
    const dashboardStale = cached(keys.dashboard);
    const pipelineStale = cached(keys.pipeline);
    const save = hook(() => useSaveActivity());
    const remove = hook(() => useDeleteActivity());
    const toggle = hook(() => useToggleFollowUp());

    await act(() => save.current.mutateAsync({ data: { description: 'Call' } as never }));
    await act(() => save.current.mutateAsync({ id: 1, data: { description: 'Call back' } }));
    await act(() => toggle.current.mutateAsync({ id: 1, done: true }));
    await act(() => toggle.current.mutateAsync({ id: 1, done: false }));
    await act(() => remove.current.mutateAsync(1));

    expect(vi.mocked(toast.success).mock.calls.map(([message]) => message)).toEqual([
      'Activity logged',
      'Activity saved',
      'Follow-up done',
      'Follow-up reopened',
      'Activity deleted',
    ]);
    expect(calls[2].body).toEqual({ follow_up_done: true });
    expect(dashboardStale()).toBe(true);
    // An activity doesn't change the board.
    expect(pipelineStale()).toBe(false);
  });

  it('changes a deal stage and says where it went', async () => {
    const { calls } = mockApi({ 'POST /deals/4/move': { id: 4 } });
    const change = hook(() => useChangeStage());
    await act(() => change.current.mutateAsync({ id: 4, stage: 'won' }));
    expect(calls[0].body).toEqual({ stage: 'won' });
    expect(toast.success).toHaveBeenCalledWith('Moved to Won');
  });
});

describe('errorMessage', () => {
  it("uses the server's message when it helps, and the fallback otherwise", () => {
    expect(errorMessage(new ApiError(0, NETWORK_MESSAGE), 'Fallback.')).toBe(NETWORK_MESSAGE);
    expect(errorMessage(new ApiError(404, 'Deal not found.'), 'Fallback.')).toBe('Deal not found.');
    expect(errorMessage(new ApiError(422, 'Invalid.'), 'Fallback.')).toBe(
      'Fallback. Check the fields marked below.',
    );
    expect(errorMessage(new ApiError(409, 'Conflict.'), 'Fallback.')).toBe('Fallback.');
    expect(errorMessage(new Error('boom'), 'Fallback.')).toBe('Fallback.');
  });
});
