import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import type { TimelineEntry } from '../../api/types';
import { Panel } from '../../components/Panel';
import { ACTIVITY_ICON, stageChangeTitle } from '../../components/TimelineEntry';
import { formatDateTime } from '../../lib/format';

const LEAD = { call: 'Call with', email: 'Email to', note: 'Note on' } as const;
const ALONE = { call: 'Call', email: 'Email', note: 'Note' } as const;

/** "Call with Nadia Kerr · Fleet tracking rollout", with the contact and the
 * deal as links; "Note on Claims workflow" when there's no contact. */
function ActivityTitle({ entry }: { entry: TimelineEntry }) {
  const type = entry.type!;
  if (entry.contact) {
    return (
      <>
        {LEAD[type]}{' '}
        <Link className="ra-who" to={`/contacts/${entry.contact.id}`}>
          {entry.contact.name}
        </Link>
        {entry.deal ? (
          <>
            <span className="ra-sep"> · </span>
            <Link to={`/deals/${entry.deal.id}`}>{entry.deal.name}</Link>
          </>
        ) : null}
      </>
    );
  }
  if (entry.deal) {
    return (
      <>
        {LEAD[type]}{' '}
        <Link className="ra-who" to={`/deals/${entry.deal.id}`}>
          {entry.deal.name}
        </Link>
      </>
    );
  }
  return <>{ALONE[type]}</>;
}

/** The 7 newest activities and stage changes (R39). */
export function RecentActivity({ entries }: { entries: TimelineEntry[] }) {
  return (
    <Panel title="Recent activity" note="Activities and stage changes" className="span-6">
      {entries.length === 0 ? (
        <p className="muted">Nothing logged yet.</p>
      ) : (
        <ol className="ra-list" aria-label="Recent activity">
          {entries.map((entry) => {
            const stage = entry.kind === 'stage_change';
            const Icon = stage ? ArrowRight : ACTIVITY_ICON[entry.type!];
            const firstLine = entry.description?.split('\n')[0];
            return (
              <li
                key={`${entry.kind}-${entry.id}`}
                className={['ra-row', stage ? 'is-stage' : ''].join(' ')}
              >
                <span className="ra-icon" aria-hidden="true">
                  <Icon size={14} />
                </span>
                <div className="ra-main">
                  <div className="ra-title">
                    {stage ? (
                      <>
                        {stageChangeTitle(entry)}
                        {entry.deal ? (
                          <>
                            <span className="ra-sep"> · </span>
                            <Link to={`/deals/${entry.deal.id}`}>{entry.deal.name}</Link>
                          </>
                        ) : null}
                      </>
                    ) : (
                      <ActivityTitle entry={entry} />
                    )}
                  </div>
                  {!stage && firstLine ? <div className="ra-detail">{firstLine}</div> : null}
                </div>
                <span className="ra-when mono">{formatDateTime(entry.occurred_at)}</span>
              </li>
            );
          })}
        </ol>
      )}
    </Panel>
  );
}
