import { ArrowRight, FileText, Mail, Pencil, Phone, Trash2 } from 'lucide-react';
import { Link } from 'react-router';
import type { TimelineEntry as Entry } from '../api/types';
import { addDays, formatDateTime, formatShortDate, todayIso } from '../lib/format';
import { ACTIVITY_LABEL, STAGE_LABEL } from '../lib/stages';
import { DateBadge } from './Badge';
import { FollowUpCheckbox } from './FollowUpCheckbox';
import { IconButton } from './IconButton';

export const ACTIVITY_ICON = { note: FileText, call: Phone, email: Mail } as const;

/** "Deal created at New" or "Moved from Proposal to Negotiation". */
export function stageChangeTitle(entry: Pick<Entry, 'from_stage' | 'to_stage'>): string {
  const to = STAGE_LABEL[entry.to_stage!];
  return entry.from_stage
    ? `Moved from ${STAGE_LABEL[entry.from_stage]} to ${to}`
    : `Deal created at ${to}`;
}

/** Overdue before today; due soon today and in the next 7 days. */
export function followUpTone(
  date: string,
  done: boolean,
  today = todayIso(),
): 'overdue' | 'soon' | 'later' | 'done' {
  if (done) return 'done';
  if (date < today) return 'overdue';
  if (date <= addDays(today, 7)) return 'soon';
  return 'later';
}

type Props = {
  entry: Entry;
  /** The page the timeline is on, so its own record isn't repeated. */
  current: { kind: 'organization' | 'contact' | 'deal'; id: number };
  onEdit?: (entry: Entry) => void;
  onDelete?: (entry: Entry) => void;
};

export function TimelineEntry({ entry, current, onEdit, onDelete }: Props) {
  const when = formatDateTime(entry.occurred_at);

  if (entry.kind === 'stage_change') {
    return (
      <li className="tl-entry tl-stage">
        <span className="tl-icon tl-icon-stage" aria-hidden="true">
          <ArrowRight size={14} />
        </span>
        <div className="tl-main">
          <div className="tl-title">{stageChangeTitle(entry)}</div>
          <div className="tl-meta">
            <span className="mono">{when}</span>
            {entry.deal && !(current.kind === 'deal' && current.id === entry.deal.id) ? (
              <Link to={`/deals/${entry.deal.id}`}>{entry.deal.name}</Link>
            ) : null}
          </div>
        </div>
      </li>
    );
  }

  const type = entry.type!;
  const Icon = ACTIVITY_ICON[type];
  const showContact =
    entry.contact && !(current.kind === 'contact' && current.id === entry.contact.id);
  const showDeal = entry.deal && !(current.kind === 'deal' && current.id === entry.deal.id);

  return (
    <li className="tl-entry">
      <span className="tl-icon" aria-hidden="true">
        <Icon size={14} />
      </span>
      <div className="tl-main">
        <div className="tl-text">
          <span className="sr-only">{ACTIVITY_LABEL[type]}: </span>
          {entry.description}
        </div>
        <div className="tl-meta">
          <span className="mono">{when}</span>
          <span className="tl-type">{ACTIVITY_LABEL[type]}</span>
          {showContact ? (
            <Link to={`/contacts/${entry.contact!.id}`}>{entry.contact!.name}</Link>
          ) : null}
          {showDeal ? <Link to={`/deals/${entry.deal!.id}`}>{entry.deal!.name}</Link> : null}
        </div>
        {entry.follow_up_date ? (
          <div className="tl-follow-up">
            <FollowUpCheckbox
              activityId={entry.id}
              done={entry.follow_up_done}
              label={`Mark follow-up on ${formatShortDate(entry.follow_up_date)} done`}
            />
            <span className={entry.follow_up_done ? 'muted tl-done' : undefined}>Follow up</span>
            <DateBadge tone={followUpTone(entry.follow_up_date, entry.follow_up_done)}>
              {formatShortDate(entry.follow_up_date)}
            </DateBadge>
          </div>
        ) : null}
      </div>
      <div className="tl-actions">
        {onEdit ? (
          <IconButton label="Edit activity" icon={Pencil} onClick={() => onEdit(entry)} />
        ) : null}
        {onDelete ? (
          <IconButton
            label="Delete activity"
            icon={Trash2}
            tone="danger"
            onClick={() => onDelete(entry)}
          />
        ) : null}
      </div>
    </li>
  );
}
