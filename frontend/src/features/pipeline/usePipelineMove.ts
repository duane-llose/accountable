import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { toast } from 'sonner';
import { api } from '../../api/client';
import { errorMessage, refresh, useMeta } from '../../api/hooks';
import { keys } from '../../api/keys';
import type { Deal, Pipeline, StageKey } from '../../api/types';
import { todayIso } from '../../lib/format';
import { applyMove, isNoOp, neighbours, type Move, type MoveRules } from '../../lib/pipelineMove';
import { isOpenStage } from '../../lib/stages';

const DEFAULT_PROBABILITY: Record<StageKey, number> = {
  new: 10,
  qualified: 25,
  proposal: 50,
  negotiation: 75,
  won: 100,
  lost: 0,
};

type Vars = { move: Move; next: Pipeline };

const MOVE_KEY = ['pipeline-move'] as const;

/** Moves a card: the board and its totals change at once, the server is
 * told, and if it refuses the card goes back with an error message (R29). */
export function usePipelineMove() {
  const queryClient = useQueryClient();
  const meta = useMeta();

  const probabilities = useMemo(() => {
    const stages = meta.data?.stages;
    return stages
      ? (Object.fromEntries(stages.map((s) => [s.key, s.probability])) as Record<StageKey, number>)
      : DEFAULT_PROBABILITY;
  }, [meta.data]);

  const mutation = useMutation({
    mutationKey: MOVE_KEY,
    mutationFn: ({ move, next }: Vars) =>
      api.post<Deal>(`/deals/${move.dealId}/move`, {
        stage: move.toStage,
        ...neighbours(next, move.dealId),
      }),
    onMutate: async ({ next }: Vars) => {
      await queryClient.cancelQueries({ queryKey: keys.pipeline });
      const previous = queryClient.getQueryData<Pipeline>(keys.pipeline);
      queryClient.setQueryData(keys.pipeline, next);
      return { previous };
    },
    onError: (error, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(keys.pipeline, context.previous);
      toast.error(errorMessage(error, "Couldn't move the deal, so it's back where it was."));
    },
    // With several moves in flight, only the last one to finish refreshes.
    // An earlier one's refresh could load the board before the server has a
    // later move, and briefly put that card back where it was.
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey: MOVE_KEY }) === 1)
        return refresh(queryClient, 'deal');
    },
  });

  return {
    /** Moves the card if it would change place; returns whether it did. */
    move(move: Move): boolean {
      const board = queryClient.getQueryData<Pipeline>(keys.pipeline);
      if (!board || isNoOp(board, move)) return false;
      const rules: MoveRules = { probabilities, today: todayIso(), isOpen: isOpenStage };
      mutation.mutate({ move, next: applyMove(board, move, rules) });
      return true;
    },
    isPending: mutation.isPending,
  };
}
