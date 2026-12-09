/** Applies a card move to the cached board, so the board and its totals
 * change the moment a card lands (R29). Pure: the board passed in is never
 * changed, so putting it back is the rollback. */
import type { Deal, Pipeline, StageKey } from '../api/types';
import { columnTotals, openTotals } from './pipelineTotals';

export type Move = {
  dealId: number;
  toStage: StageKey;
  /** Where the card goes in the target column, counted without the card itself. */
  index: number;
};

export type MoveRules = {
  probabilities: Record<StageKey, number>;
  /** Today's date, YYYY-MM-DD. */
  today: string;
  isOpen: (stage: StageKey) => boolean;
};

export function findCard(
  board: Pipeline,
  dealId: number,
): { stage: StageKey; index: number; card: Deal } | null {
  for (const column of board.columns) {
    const index = column.cards.findIndex((c) => c.id === dealId);
    if (index >= 0) return { stage: column.stage, index, card: column.cards[index] };
  }
  return null;
}

/** True when the move would leave the card where it is. */
export function isNoOp(board: Pipeline, move: Move): boolean {
  const from = findCard(board, move.dealId);
  return !from || (from.stage === move.toStage && from.index === move.index);
}

/** The card as it will be after the move: a new stage takes its probability,
 * and Won or Lost close today (the same rules as the backend). */
function moved(card: Deal, toStage: StageKey, rules: MoveRules): Deal {
  if (card.stage === toStage) return card;
  const open = rules.isOpen(toStage);
  const close_date = open ? card.close_date : rules.today;
  const probability = rules.probabilities[toStage];
  return {
    ...card,
    stage: toStage,
    probability,
    expected_cents: Math.floor((card.value_cents * probability + 50) / 100),
    close_date,
    late: open && close_date < rules.today,
  };
}

export function applyMove(board: Pipeline, move: Move, rules: MoveRules): Pipeline {
  const from = findCard(board, move.dealId);
  if (!from) return board;
  const card = moved(from.card, move.toStage, rules);

  const columns = board.columns.map((column) => {
    if (column.stage !== from.stage && column.stage !== move.toStage) return column;
    let cards = column.cards.filter((c) => c.id !== move.dealId);
    if (column.stage === move.toStage) {
      const index = Math.max(0, Math.min(move.index, cards.length));
      cards = [...cards.slice(0, index), card, ...cards.slice(index)];
    }
    return { ...column, cards, totals: columnTotals(cards) };
  });

  return { ...board, columns, open_totals: openTotals(columns) };
}

/** The cards either side of the deal in its column, for `POST /deals/{id}/move`:
 * `after_id` is the card above it, `before_id` the card below. */
export function neighbours(
  board: Pipeline,
  dealId: number,
): { after_id: number | null; before_id: number | null } {
  const at = findCard(board, dealId);
  if (!at) return { after_id: null, before_id: null };
  const cards = board.columns.find((c) => c.stage === at.stage)!.cards;
  return {
    after_id: cards[at.index - 1]?.id ?? null,
    before_id: cards[at.index + 1]?.id ?? null,
  };
}
