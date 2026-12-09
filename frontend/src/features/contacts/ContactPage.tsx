import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useContact, useDeleteRecord } from '../../api/hooks';
import type { TimelineEntry } from '../../api/types';
import { StageBadge, StatusBadge } from '../../components/Badge';
import { ConfirmDelete } from '../../components/ConfirmDelete';
import { ErrorState } from '../../components/ErrorState';
import { Money } from '../../components/Money';
import { Panel } from '../../components/Panel';
import { Timeline } from '../../components/Timeline';
import { plural } from '../../lib/format';
import { ActivityForm } from '../activities/ActivityForm';
import { LogActivityButton } from '../activities/LogActivityButton';
import {
  DetailList,
  LinkedList,
  RecordHeader,
  RecordLayout,
  RecordSkeleton,
} from '../records/RecordParts';
import { ContactForm } from './ContactForm';

const BACK = { to: '/contacts', label: 'Contacts' };

/** A contact with their details, deals and timeline (R20). */
export function ContactPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const query = useContact(id);
  const remove = useDeleteRecord('contacts');
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [activity, setActivity] = useState<TimelineEntry | null>(null);

  if (query.isPending) return <RecordSkeleton />;
  if (query.isError)
    return (
      <ErrorState
        error={query.error}
        what="the contact"
        back={BACK}
        onRetry={() => query.refetch()}
      />
    );

  const contact = query.data;
  const ref = { id: contact.id, name: contact.name };

  return (
    <>
      <RecordHeader
        back={BACK}
        title={contact.name}
        facts={[
          contact.job_title,
          contact.organization ? (
            <Link to={`/organizations/${contact.organization.id}`}>
              {contact.organization.name}
            </Link>
          ) : (
            'No organization'
          ),
          <StatusBadge status={contact.status} />,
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
                    'Organization',
                    contact.organization ? (
                      <Link to={`/organizations/${contact.organization.id}`}>
                        {contact.organization.name}
                      </Link>
                    ) : (
                      <span className="muted">No organization</span>
                    ),
                  ],
                  ['Status', <StatusBadge status={contact.status} />],
                  [
                    'Email',
                    contact.email ? <a href={`mailto:${contact.email}`}>{contact.email}</a> : null,
                  ],
                  ['Phone', contact.phone ? <span className="mono">{contact.phone}</span> : null],
                  ['Job title', contact.job_title],
                ]}
              />
            </Panel>
            <Panel title="Deals" note={plural(contact.deals.length, 'deal')}>
              <LinkedList label="Deals" empty="Not the main contact on any deal.">
                {contact.deals.map((d) => (
                  <li key={d.id}>
                    <div className="linked-main">
                      <Link to={`/deals/${d.id}`}>{d.name}</Link>
                      <span className="linked-sub">{d.organization.name}</span>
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
          <Panel title="Timeline" actions={<LogActivityButton initial={{ contact: ref }} />}>
            <Timeline
              kind="contacts"
              id={contact.id}
              onEdit={setActivity}
              emptyMessage="Nothing logged with this contact yet."
            />
          </Panel>
        }
      />
      <ContactForm open={editing} editId={contact.id} onClose={() => setEditing(false)} />
      <ActivityForm open={activity !== null} entry={activity} onClose={() => setActivity(null)} />
      <ConfirmDelete
        kind="contact"
        target={deleting ? ref : null}
        deleting={remove.isPending}
        onCancel={() => setDeleting(false)}
        onConfirm={(contactId) =>
          remove.mutate(contactId, {
            onSuccess: () => navigate(BACK.to),
            onSettled: () => setDeleting(false),
          })
        }
      />
    </>
  );
}
