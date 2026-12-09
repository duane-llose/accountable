/** Display names and order for stages, statuses and activity types. The
 * probabilities and other rules come from the backend (`/api/meta`). */
import type { ActivityType, StageKey, StatusKey } from '../api/types';

export const STAGES: { key: StageKey; label: string; open: boolean }[] = [
  { key: 'new', label: 'New', open: true },
  { key: 'qualified', label: 'Qualified', open: true },
  { key: 'proposal', label: 'Proposal', open: true },
  { key: 'negotiation', label: 'Negotiation', open: true },
  { key: 'won', label: 'Won', open: false },
  { key: 'lost', label: 'Lost', open: false },
];

export const STAGE_LABEL: Record<StageKey, string> = Object.fromEntries(
  STAGES.map((s) => [s.key, s.label]),
) as Record<StageKey, string>;

export const OPEN_STAGES = STAGES.filter((s) => s.open).map((s) => s.key);

export function isOpenStage(stage: StageKey): boolean {
  return OPEN_STAGES.includes(stage);
}

export const STATUSES: { key: StatusKey; label: string }[] = [
  { key: 'lead', label: 'Lead' },
  { key: 'qualified', label: 'Qualified' },
  { key: 'customer', label: 'Customer' },
];

export const STATUS_LABEL: Record<StatusKey, string> = {
  lead: 'Lead',
  qualified: 'Qualified',
  customer: 'Customer',
};

export const ACTIVITY_TYPES: { key: ActivityType; label: string }[] = [
  { key: 'note', label: 'Note' },
  { key: 'call', label: 'Call' },
  { key: 'email', label: 'Email' },
];

export const ACTIVITY_LABEL: Record<ActivityType, string> = {
  note: 'Note',
  call: 'Call',
  email: 'Email',
};

/** Chart colors for the stages, as CSS custom properties. */
export const STAGE_CHART_COLOR: Record<StageKey, string> = {
  new: 'var(--chart-new)',
  qualified: 'var(--chart-qualified)',
  proposal: 'var(--chart-proposal)',
  negotiation: 'var(--chart-negotiation)',
  won: 'var(--chart-won)',
  lost: 'var(--sea-mist)',
};
