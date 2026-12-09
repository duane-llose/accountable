import { describe, expect, it } from 'vitest';
import type { Deal, Pipeline, StageKey } from '../api/types';
import { applyMove, isNoOp, neighbours, type MoveRules } from './pipelineMove';
import { columnTotals } from './pipelineTotals';

const PROBABILITIES: Record<StageKey, number> = {
  new: 10,
  qualified: 25,
  proposal: 50,
  negotiation: 75,
  won: 100,
  lost: 0,
};
const rules: MoveRules = {
  probabilities: PROBABILITIES,
  today: '2026-06-15',
  isOpen: (s) => s !== 'won' && s !== 'lost',
};

function deal(
  id: number,
  stage: StageKey,
  value: number,
  close_date = '2026-07-01',
  probability = PROBABILITIES[stage],
): Deal {
  return {
    id,
    name: `Deal ${id}`,
    organization: { id: 1, name: 'Acme' },
    contact: null,
    stage,
    value_cents: value,
    probability,
    expected_cents: Math.floor((value * probability + 50) / 100),
    close_date,
    position: id,
    late: stage !== 'won' && stage !== 'lost' && close_date < '2026-06-15',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  };
}

function board(cards: Deal[]): Pipeline {
  const stages: StageKey[] = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'];
  const columns = stages.map((stage) => {
    const inColumn = cards.filter((c) => c.stage === stage);
    return {
      stage,
      label: stage,
      open: rules.isOpen(stage),
      cards: inColumn,
      totals: columnTotals(inColumn),
    };
  });
  return {
    columns,
    open_totals: columnTotals(columns.filter((c) => c.open).flatMap((c) => c.cards)),
    closed_window_days: 90,
  };
}

const ids = (b: Pipeline, stage: StageKey) =>
  b.columns.find((c) => c.stage === stage)!.cards.map((c) => c.id);
const column = (b: Pipeline, stage: StageKey) => b.columns.find((c) => c.stage === stage)!;

const start = () =>
  board([
    deal(1, 'new', 100_000),
    deal(2, 'new', 200_000),
    deal(3, 'new', 300_000),
    deal(4, 'proposal', 1_000_000),
    deal(5, 'won', 50_000),
  ]);

describe('applyMove', () => {
  it('moves a card down and up within its column', () => {
    const b = start();
    expect(ids(applyMove(b, { dealId: 1, toStage: 'new', index: 2 }, rules), 'new')).toEqual([
      2, 3, 1,
    ]);
    expect(ids(applyMove(b, { dealId: 3, toStage: 'new', index: 0 }, rules), 'new')).toEqual([
      3, 1, 2,
    ]);
    expect(ids(applyMove(b, { dealId: 2, toStage: 'new', index: 1 }, rules), 'new')).toEqual([
      1, 2, 3,
    ]);
  });

  it('moves a card across columns with the new stage and its probability', () => {
    const after = applyMove(start(), { dealId: 2, toStage: 'proposal', index: 0 }, rules);
    expect(ids(after, 'new')).toEqual([1, 3]);
    expect(ids(after, 'proposal')).toEqual([2, 4]);
    const card = column(after, 'proposal').cards[0];
    expect(card).toMatchObject({
      stage: 'proposal',
      probability: 50,
      expected_cents: 100_000,
      close_date: '2026-07-01',
    });
  });

  it('updates both columns and the open totals', () => {
    const after = applyMove(start(), { dealId: 2, toStage: 'proposal', index: 1 }, rules);
    expect(column(after, 'new').totals).toEqual({
      count: 2,
      value_cents: 400_000,
      expected_cents: 40_000,
    });
    expect(column(after, 'proposal').totals).toEqual({
      count: 2,
      value_cents: 1_200_000,
      expected_cents: 600_000,
    });
    expect(after.open_totals).toEqual({
      count: 4,
      value_cents: 1_600_000,
      expected_cents: 640_000,
    });
  });

  it('closes today on Won and Lost, and leaves the open totals', () => {
    const late = board([deal(1, 'negotiation', 400_000, '2026-06-01'), deal(5, 'won', 50_000)]);
    expect(column(late, 'negotiation').cards[0].late).toBe(true);
    const won = applyMove(late, { dealId: 1, toStage: 'won', index: 1 }, rules);
    expect(column(won, 'won').cards[1]).toMatchObject({
      stage: 'won',
      probability: 100,
      close_date: '2026-06-15',
      late: false,
    });
    expect(won.open_totals).toEqual({ count: 0, value_cents: 0, expected_cents: 0 });
    expect(column(won, 'won').totals).toEqual({
      count: 2,
      value_cents: 450_000,
      expected_cents: 450_000,
    });

    const lost = applyMove(late, { dealId: 1, toStage: 'lost', index: 0 }, rules);
    expect(column(lost, 'lost').cards[0]).toMatchObject({
      probability: 0,
      expected_cents: 0,
      close_date: '2026-06-15',
    });
  });

  it('marks a reopened deal late when its close date has passed', () => {
    const b = board([deal(5, 'won', 50_000, '2026-06-01')]);
    const reopened = applyMove(b, { dealId: 5, toStage: 'qualified', index: 0 }, rules);
    expect(column(reopened, 'qualified').cards[0]).toMatchObject({
      probability: 25,
      late: true,
      close_date: '2026-06-01',
    });
  });

  it('keeps a hand-set probability when the stage does not change', () => {
    const b = board([deal(1, 'new', 100_000, '2026-07-01', 40), deal(2, 'new', 100_000)]);
    const after = applyMove(b, { dealId: 1, toStage: 'new', index: 1 }, rules);
    expect(column(after, 'new').cards[1].probability).toBe(40);
  });

  it('clamps the index to the column', () => {
    expect(ids(applyMove(start(), { dealId: 4, toStage: 'new', index: 99 }, rules), 'new')).toEqual(
      [1, 2, 3, 4],
    );
    expect(ids(applyMove(start(), { dealId: 4, toStage: 'new', index: -3 }, rules), 'new')).toEqual(
      [4, 1, 2, 3],
    );
  });

  it('leaves the board passed in untouched, so restoring it is the rollback', () => {
    const b = start();
    const copy = structuredClone(b);
    const after = applyMove(b, { dealId: 1, toStage: 'won', index: 0 }, rules);
    expect(after).not.toEqual(b);
    expect(b).toEqual(copy);
    // Unchanged columns are shared, not copied.
    expect(column(after, 'qualified')).toBe(column(b, 'qualified'));
  });

  it('ignores an unknown card', () => {
    const b = start();
    expect(applyMove(b, { dealId: 99, toStage: 'new', index: 0 }, rules)).toBe(b);
  });
});

describe('isNoOp and neighbours', () => {
  it('knows a drop in the same place', () => {
    expect(isNoOp(start(), { dealId: 2, toStage: 'new', index: 1 })).toBe(true);
    expect(isNoOp(start(), { dealId: 2, toStage: 'new', index: 0 })).toBe(false);
    expect(isNoOp(start(), { dealId: 2, toStage: 'qualified', index: 0 })).toBe(false);
  });

  it('gives the card above and the card below', () => {
    const after = applyMove(start(), { dealId: 4, toStage: 'new', index: 1 }, rules);
    expect(neighbours(after, 4)).toEqual({ after_id: 1, before_id: 2 });
    const top = applyMove(start(), { dealId: 4, toStage: 'new', index: 0 }, rules);
    expect(neighbours(top, 4)).toEqual({ after_id: null, before_id: 1 });
    const alone = applyMove(start(), { dealId: 4, toStage: 'qualified', index: 0 }, rules);
    expect(neighbours(alone, 4)).toEqual({ after_id: null, before_id: null });
  });
});
