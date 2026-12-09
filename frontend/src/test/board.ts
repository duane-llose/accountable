/** Deals and boards for the pipeline's tests. */
import type { Deal, Pipeline, StageKey } from '../api/types';
import { columnTotals, openTotals } from '../lib/pipelineTotals';
import { STAGE_LABEL } from '../lib/stages';

const STAGES: StageKey[] = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'];
const PROBABILITY: Record<StageKey, number> = {
  new: 10,
  qualified: 25,
  proposal: 50,
  negotiation: 75,
  won: 100,
  lost: 0,
};

export function boardDeal(id: number, stage: StageKey, fields: Partial<Deal> = {}): Deal {
  const value_cents = fields.value_cents ?? 1_000_000;
  const probability = PROBABILITY[stage];
  return {
    id,
    name: `Deal ${id}`,
    organization: { id: 1, name: 'Acme' },
    contact: { id: 3, name: 'Nadia Kerr' },
    stage,
    value_cents,
    probability,
    expected_cents: Math.floor((value_cents * probability + 50) / 100),
    close_date: '2099-01-15',
    position: id,
    late: false,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...fields,
  };
}

export function boardOf(deals: Deal[]): Pipeline {
  const columns = STAGES.map((stage) => {
    const cards = deals.filter((d) => d.stage === stage);
    return {
      stage,
      label: STAGE_LABEL[stage],
      open: stage !== 'won' && stage !== 'lost',
      cards,
      totals: columnTotals(cards),
    };
  });
  return { columns, open_totals: openTotals(columns), closed_window_days: 90 };
}
