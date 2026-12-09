import type { StageKey, StatusKey } from '../api/types';
import { STAGE_LABEL, STATUS_LABEL } from '../lib/stages';

export function StageBadge({ stage }: { stage: StageKey }) {
  return <span className={`badge badge-stage-${stage}`}>{STAGE_LABEL[stage]}</span>;
}

export function StatusBadge({ status }: { status: StatusKey }) {
  return <span className={`badge badge-status-${status}`}>{STATUS_LABEL[status]}</span>;
}

export function LateBadge() {
  return <span className="badge badge-late">Late</span>;
}

/** A soft date badge: Raspberry tint for overdue, Marigold tint for today
 * or soon, neutral otherwise. */
export function DateBadge({
  tone,
  children,
}: {
  tone: 'overdue' | 'soon' | 'later' | 'done';
  children: string;
}) {
  return <span className={`badge badge-soft badge-soft-${tone}`}>{children}</span>;
}
