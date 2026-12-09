import type { Dashboard, MonthPoint, TimelineEntry } from '../api/types';

/** Twelve months to June 2026, which is partial: May is the highest. */
export function months(): MonthPoint[] {
  const values = [5, 8, 3, 12, 0, 7, 9, 4, 6, 11, 20, 2];
  return values.map((v, i) => {
    const month = new Date(Date.UTC(2025, 6 + i, 1)).toISOString().slice(0, 7);
    return {
      month,
      won_value_cents: v * 1_000_000,
      won_count: v % 5,
      partial: i === values.length - 1,
    };
  });
}

export function entry(id: number, fields: Partial<TimelineEntry> = {}): TimelineEntry {
  return {
    kind: 'activity',
    id,
    type: 'call',
    description: `Activity ${id}`,
    occurred_at: '2026-06-14T15:00:00Z',
    follow_up_date: null,
    follow_up_done: false,
    from_stage: null,
    to_stage: null,
    contact: { id: 3, name: 'Nadia Kerr' },
    deal: { id: 7, name: 'Fleet tracking' },
    organization: { id: 1, name: 'Acme' },
    ...fields,
  };
}

export function dashboard(): Dashboard {
  return {
    today: '2026-06-15',
    tiles: {
      open_pipeline: { count: 12, value_cents: 48_500_000 },
      expected_cents: 21_000_000,
      won_this_month: {
        count: 1,
        value_cents: 2_000_000,
        last_month: '2026-05',
        last_month_value_cents: 20_000_000,
      },
      follow_ups: { overdue: 2, today: 1, upcoming: 4 },
    },
    months: months(),
    pipeline_by_stage: [
      { stage: 'new', label: 'New', count: 4, value_cents: 10_000_000, expected_cents: 1_000_000 },
      {
        stage: 'qualified',
        label: 'Qualified',
        count: 3,
        value_cents: 30_000_000,
        expected_cents: 7_500_000,
      },
      { stage: 'proposal', label: 'Proposal', count: 0, value_cents: 0, expected_cents: 0 },
      {
        stage: 'negotiation',
        label: 'Negotiation',
        count: 1,
        value_cents: 8_500_000,
        expected_cents: 6_375_000,
      },
    ],
    late: { count: 2, value_cents: 3_000_000 },
    closing_this_month: { count: 3, value_cents: 4_500_000 },
    funnel: [
      { stage: 'new', label: 'New', count: 40, value_cents: 80_000_000, pct_of_previous: null },
      {
        stage: 'qualified',
        label: 'Qualified',
        count: 25,
        value_cents: 50_000_000,
        pct_of_previous: 63,
      },
      { stage: 'won', label: 'Won', count: 1, value_cents: 10_000_000, pct_of_previous: 20 },
    ],
    funnel_since: '2025-06-15',
    recent: [entry(1)],
  };
}
