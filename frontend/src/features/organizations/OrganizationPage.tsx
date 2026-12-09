import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useDeleteRecord, useOrganization } from '../../api/hooks';
import type { TimelineEntry } from '../../api/types';
import { StageBadge, StatusBadge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { ConfirmDelete } from '../../components/ConfirmDelete';
import { ErrorState } from '../../components/ErrorState';
import { Money } from '../../components/Money';
import { Panel } from '../../components/Panel';
import { Timeline } from '../../components/Timeline';
import { plural } from '../../lib/format';
import { websiteHref, websiteLabel } from '../../lib/website';
import { ActivityForm } from '../activities/ActivityForm';
import { ContactForm } from '../contacts/ContactForm';
import { DealForm } from '../deals/DealForm';
import {
  DetailList,
  LinkedList,
  RecordHeader,
  RecordLayout,
  RecordSkeleton,
} from '../records/RecordParts';
import { OrganizationForm } from './OrganizationForm';

const BACK = { to: '/organizations', label: 'Organizations' };

/** An organization with its contacts, deals and timeline (R19). */
export function OrganizationPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const query = useOrganization(id);
  const remove = useDeleteRecord('organizations');
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [adding, setAdding] = useState<'contact' | 'deal' | null>(null);
  const [activity, setActivity] = useState<TimelineEntry | null>(null);

  if (query.isPending) return <RecordSkeleton />;
  if (query.isError)
    return (
      <ErrorState
        error={query.error}
        what="the organization"
        back={BACK}
        onRetry={() => query.refetch()}
      />
    );

  const org = query.data;
  const ref = { id: org.id, name: org.name };

  return (
    <>
      <RecordHeader
        back={BACK}
        title={org.name}
        facts={[
          org.industry,
          plural(org.contact_count, 'contact'),
          plural(org.open_deal_count, 'open deal'),
          <>
            <Money cents={org.open_pipeline_cents} /> open pipeline
          </>,
        ]}
        onEdit={() => setEditing(true)}
        onDelete={() => setDeleting(true)}
      />
      <RecordLayout
        side={
          <>
            <Panel title="Details">
              <DetailList
                items={[
                  [
                    'Website',
                    org.website ? (
                      <a href={websiteHref(org.website)} target="_blank" rel="noreferrer">
                        {websiteLabel(org.website)}
                      </a>
                    ) : null,
                  ],
                  ['Industry', org.industry],
                  ['Notes', org.notes],
                ]}
              />
            </Panel>
            <Panel
              title="Contacts"
              note={plural(org.contacts.length, 'contact')}
              actions={
                <Button size="sm" icon={Plus} onClick={() => setAdding('contact')}>
                  Add contact
                </Button>
              }
            >
              <LinkedList label="Contacts" empty="No contacts yet.">
                {org.contacts.map((c) => (
                  <li key={c.id}>
                    <div className="linked-main">
                      <Link to={`/contacts/${c.id}`}>{c.name}</Link>
                      <span className="linked-sub">{c.job_title ?? c.email ?? 'No job title'}</span>
                    </div>
                    <StatusBadge status={c.status} />
                  </li>
                ))}
              </LinkedList>
            </Panel>
            <Panel
              title="Deals"
              note={plural(org.deals.length, 'deal')}
              actions={
                <Button size="sm" icon={Plus} onClick={() => setAdding('deal')}>
                  Add deal
                </Button>
              }
            >
              <LinkedList label="Deals" empty="No deals yet.">
                {org.deals.map((d) => (
                  <li key={d.id}>
                    <div className="linked-main">
                      <Link to={`/deals/${d.id}`}>{d.name}</Link>
                      <span className="linked-sub">{d.contact?.name ?? 'No main contact'}</span>
                    </div>
                    <StageBadge stage={d.stage} />
                    <Money className="linked-figure" cents={d.value_cents} />
                  </li>
                ))}
              </LinkedList>
            </Panel>
          </>
        }
        timeline={
          <Panel title="Timeline" note="Activities and stage changes">
            <Timeline
              kind="organizations"
              id={org.id}
              onEdit={setActivity}
              emptyMessage="Nothing logged for this organization yet."
            />
          </Panel>
        }
      />
      <OrganizationForm open={editing} editId={org.id} onClose={() => setEditing(false)} />
      <ContactForm open={adding === 'contact'} organization={ref} onClose={() => setAdding(null)} />
      <DealForm
        open={adding === 'deal'}
        initial={{ organization: ref }}
        onClose={() => setAdding(null)}
      />
      <ActivityForm open={activity !== null} entry={activity} onClose={() => setActivity(null)} />
      <ConfirmDelete
        kind="organization"
        target={deleting ? ref : null}
        deleting={remove.isPending}
        onCancel={() => setDeleting(false)}
        onConfirm={(orgId) =>
          remove.mutate(orgId, {
            onSuccess: () => navigate(BACK.to),
            onSettled: () => setDeleting(false),
          })
        }
      />
    </>
  );
}
