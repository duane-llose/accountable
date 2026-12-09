import { describe, expect, it } from 'vitest';
import { boardDeal, boardOf } from '../test/board';
import { applyMove, findCard, neighbours } from './pipelineMove';

const board = boardOf([boardDeal(1, 'new')]);
const rules = {
  probabilities: { new: 10, qualified: 25, proposal: 50, negotiation: 75, won: 100, lost: 0 },
  today: '2026-06-15',
  isOpen: (stage: string) => stage !== 'won' && stage !== 'lost',
};

describe('a deal that is no longer on the board', () => {
  it('is not found, has no neighbours, and moving it changes nothing', () => {
    expect(findCard(board, 99)).toBeNull();
    expect(neighbours(board, 99)).toEqual({ after_id: null, before_id: null });
    expect(applyMove(board, { dealId: 99, toStage: 'won', index: 0 }, rules)).toBe(board);
  });
});
