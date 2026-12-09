import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { keys } from '../../api/keys';
import type { Deal, Pipeline, StageKey } from '../../api/types';
import { findCard } from '../../lib/pipelineMove';
import { columnTotals } from '../../lib/pipelineTotals';
import { testQueryClient } from '../../test/render';
import { usePipelineMove } from './usePipelineMove';

const STAGES: StageKey[] = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'];

function deal(id: number, stage: StageKey): Deal {
  return {
    id,
    name: `Deal ${id}`,
    organization: { id: 1, name: 'Acme' },
    contact: null,
    stage,
    value_cents: 100_000,
    probability: 10,
    expected_cents: 10_000,
    close_date: '2099-01-01',
    position: id,
    late: false,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  };
}

function board(cards: Deal[]): Pipeline {
  const columns = STAGES.map((stage) => {
    const inColumn = cards.filter((c) => c.stage === stage);
    return {
      stage,
      label: stage,
      open: stage !== 'won' && stage !== 'lost',
      cards: inColumn,
      totals: columnTotals(inColumn),
    };
  });
  return { columns, open_totals: columnTotals(cards), closed_window_days: 90 };
}

/** A fetch stub whose move calls wait until the test lets them answer. */
function stubFetch() {
  const pending = new Map<string, () => void>();
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL) => {
      const path = new URL(String(input), 'http://127.0.0.1').pathname;
      if (!path.endsWith('/move'))
        return Promise.resolve(new Response('{"detail":"Not found."}', { status: 404 }));
      return new Promise<Response>((resolve) => {
        pending.set(path, () =>
          resolve(new Response(JSON.stringify(deal(1, 'qualified')), { status: 200 })),
        );
      });
    }),
  );
  return { answer: (path: string) => pending.get(path)!(), pending };
}

afterEach(() => vi.unstubAllGlobals());

describe('usePipelineMove', () => {
  it('refreshes only after the last of several moves, so an earlier refresh cannot undo a later move', async () => {
    const queryClient = testQueryClient();
    queryClient.setQueryData(keys.pipeline, board([deal(1, 'new'), deal(2, 'new')]));
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { answer, pending } = stubFetch();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => usePipelineMove(), { wrapper });

    act(() => {
      result.current.move({ dealId: 1, toStage: 'qualified', index: 0 });
    });
    await waitFor(() => expect(pending.has('/api/deals/1/move')).toBe(true));
    act(() => {
      result.current.move({ dealId: 2, toStage: 'qualified', index: 1 });
    });
    await waitFor(() => expect(pending.has('/api/deals/2/move')).toBe(true));

    // The first move finishes while the second is still on its way.
    await act(async () => answer('/api/deals/1/move'));
    await waitFor(() => expect(queryClient.isMutating()).toBe(1));
    expect(invalidate).not.toHaveBeenCalled();
    const cached = queryClient.getQueryData<Pipeline>(keys.pipeline)!;
    expect(findCard(cached, 2)?.stage).toBe('qualified');

    // The last one to finish refreshes everything.
    await act(async () => answer('/api/deals/2/move'));
    await waitFor(() => expect(invalidate).toHaveBeenCalled());
  });
});
