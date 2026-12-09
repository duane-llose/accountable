import { Link } from 'react-router';
import { useFollowUps } from '../../api/hooks';
import type { TimelineEntry } from '../../api/types';
import { DateBadge } from '../../components/Badge';
import { ErrorState } from '../../components/ErrorState';
import { FollowUpCheckbox } from '../../components/FollowUpCheckbox';
import { Panel } from '../../components/Panel';
import { Skeleton } from '../../components/Skeleton';
import { ACTIVITY_ICON } from '../../components/TimelineEntry';
import { count, formatShortDate } from '../../lib/format';

const GROUPS = [
  { key: 'overdue', title: 'Overdue', tone: 'overdue' },
  { key: 'today', title: 'Due today', tone: 'soon' },
  { key: 'upcoming', title: 'Next 7 days', tone: 'later' },
] as const;

/** Follow-ups due, grouped, each with a checkbox to mark it done (R38, R25). */
export function FollowUps() {
  const followUps = useFollowUps();

  return (
    <Panel title="Follow-ups" note="Tick to mark done" className="span-6 follow-ups">
      {followUps.isPending ? (
        <div role="status" aria-label="Loading follow-ups">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} height={36} />
          ))}
        </div>
      ) : followUps.isError ? (
        <ErrorState
          error={followUps.error}
          what="the follow-ups"
          onRetry={() => followUps.refetch()}
        />
      ) : GROUPS.every((g) => followUps.data[g.key].count === 0) ? (
        <p className="muted">No follow-ups due.</p>
      ) : (
        <div className="fu-scroll">
          {GROUPS.map((group) => {
            const data = followUps.data[group.key];
            if (data.count === 0) return null;
            return (
              <section key={group.key} className="fu-group" aria-label={group.title}>
                <h3 className="fu-heading">
                  <span>{group.title}</span>
                  <span className="mono">{count(data.count)}</span>
                </h3>
                <ul className="fu-list">
                  {data.items.map((item) => (
                    <FollowUpRow key={item.id} item={item} tone={group.tone} />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </Panel>
  );
}

function FollowUpRow({ item, tone }: { item: TimelineEntry; tone: 'overdue' | 'soon' | 'later' }) {
  const Icon = ACTIVITY_ICON[item.type!];
  const date = formatShortDate(item.follow_up_date!);
  const target = item.deal
    ? { to: `/deals/${item.deal.id}`, name: item.deal.name }
    : item.contact
      ? { to: `/contacts/${item.contact.id}`, name: item.contact.name }
      : null;
  return (
    <li className="fu-row">
      <FollowUpCheckbox
        activityId={item.id}
        done={item.follow_up_done}
        label={`Mark "${item.description}" done`}
      />
      <div className="fu-main">
        <div className="fu-text">{item.description}</div>
        {target ? (
          <Link className="fu-link" to={target.to}>
            <Icon size={13} aria-hidden="true" />
            <span>{target.name}</span>
          </Link>
        ) : null}
      </div>
      <DateBadge tone={tone}>{date}</DateBadge>
    </li>
  );
}
