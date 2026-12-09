import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useDeal, useDeleteRecord } from '../../api/hooks';
import type { TimelineEntry } from '../../api/types';
import { LateBadge, StageBadge } from '../../components/Badge';
import { CloseDate } from '../../components/CloseDate';
import { ConfirmDelete } from '../../components/ConfirmDelete';
import { ErrorState } from '../../components/ErrorState';
import { Money } from '../../components/Money';
import { Panel } from '../../components/Panel';
import { Timeline } from '../../components/Timeline';
import { percent } from '../../lib/format';
import { ActivityForm } from '../activities/ActivityForm';
import { LogActivityButton } from '../activities/LogActivityButton';
import { DetailList, RecordHeader, RecordLayout, RecordSkeleton } from '../records/RecordParts';
import { DealForm } from './DealForm';
import { StageControl } from './StageControl';

const BACK = { to: '/deals', label: 'Deals' };

/** A deal with its details, stage control and timeline (R21). */
export function DealPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const query = useDeal(id);
  const remove = useDeleteRecord('deals');
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [activity, setActivity] = useState<TimelineEntry | null>(null);

  if (query.isPending) return <RecordSkeleton />;
  if (query.isError)
    return (
      <ErrorState error={query.error} what="the deal" back={BACK} onRetry={() => query.refetch()} />
    );

  const deal = query.data;
  const ref = { id: deal.id, name: deal.name };

  return (
    <>
      <RecordHeader
        back={BACK}
        title={deal.name}
        facts={[
          <Link to={`/organizations/${deal.organization.id}`}>{deal.organization.name}</Link>,
          <StageBadge stage={deal.stage} />,
          <Money cents={deal.value_cents} />,
          deal.late ? <LateBadge /> : null,
        ]}
        onEdit={() => setEditing(true)}
        onDelete={() => setDeleting(true)}
      >
        <StageControl deal={deal} />
      </RecordHeader>
      <RecordLayout
        side={
          <Panel title="Details">
            <DetailList
              items={[
                [
                  'Organization',
                  <Link to={`/organizations/${deal.organization.id}`}>
                    {deal.organization.name}
                  </Link>,
                ],
                [
                  'Main contact',
                  deal.contact ? (
                    <Link to={`/contacts/${deal.contact.id}`}>{deal.contact.name}</Link>
                  ) : (
                    <span className="muted">No main contact</span>
                  ),
                ],
                ['Stage', <StageBadge stage={deal.stage} />],
                ['Value', <Money cents={deal.value_cents} />],
                ['Probability', <span className="mono">{percent(deal.probability)}</span>],
                ['Expected revenue', <Money cents={deal.expected_cents} />],
                ['Close date', <CloseDate deal={deal} />],
              ]}
            />
          </Panel>
        }
        timeline={
          <Panel
            title="Timeline"
            actions={<LogActivityButton initial={{ deal: ref, contact: deal.contact }} />}
          >
            <Timeline
              kind="deals"
              id={deal.id}
              onEdit={setActivity}
              emptyMessage="Nothing logged on this deal yet."
            />
          </Panel>
        }
      />
      <DealForm open={editing} editId={deal.id} onClose={() => setEditing(false)} />
      <ActivityForm open={activity !== null} entry={activity} onClose={() => setActivity(null)} />
      <ConfirmDelete
        kind="deal"
        target={deleting ? ref : null}
        deleting={remove.isPending}
        onCancel={() => setDeleting(false)}
        onConfirm={(dealId) =>
          remove.mutate(dealId, {
            onSuccess: () => navigate(BACK.to),
            onSettled: () => setDeleting(false),
          })
        }
      />
    </>
  );
}
