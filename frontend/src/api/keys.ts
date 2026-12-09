/** Query keys, in one place so the invalidation map can find them. */
export type RecordKind = 'organizations' | 'contacts' | 'deals';

export const keys = {
  meta: ['meta'] as const,
  list: (kind: RecordKind, params: object) => [kind, 'list', params] as const,
  detail: (kind: RecordKind, id: number) => [kind, 'detail', id] as const,
  impact: (kind: RecordKind, id: number) => [kind, 'impact', id] as const,
  timeline: (kind: RecordKind, id: number) => ['timeline', kind, id] as const,
  pipeline: ['pipeline'] as const,
  dashboard: ['dashboard'] as const,
  followUps: ['follow-ups'] as const,
  options: (kind: 'organizations' | 'contacts' | 'deals', params: object) =>
    ['options', kind, params] as const,
};

/** What each kind of change refreshes (R40). Every change to records can move
 * counts, totals, names and timelines shown elsewhere, so the lists, record
 * pages, pipeline and dashboard are all refreshed. */
export const invalidates = {
  organization: [
    ['organizations'],
    ['contacts'],
    ['deals'],
    ['timeline'],
    ['pipeline'],
    ['dashboard'],
    ['follow-ups'],
    ['options'],
  ],
  contact: [
    ['contacts'],
    ['organizations'],
    ['deals'],
    ['timeline'],
    ['pipeline'],
    ['dashboard'],
    ['follow-ups'],
    ['options'],
  ],
  deal: [
    ['deals'],
    ['organizations'],
    ['contacts'],
    ['timeline'],
    ['pipeline'],
    ['dashboard'],
    ['follow-ups'],
    ['options'],
  ],
  activity: [['timeline'], ['dashboard'], ['follow-ups']],
} as const;
