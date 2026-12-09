import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useContacts, useDeleteRecord } from '../../api/hooks';
import type { ContactRow, StatusKey } from '../../api/types';
import { StatusBadge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { ConfirmDelete } from '../../components/ConfirmDelete';
import { DataTable, type Column } from '../../components/DataTable';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { IconButton } from '../../components/IconButton';
import { PageHeader } from '../../components/PageHeader';
import { Pagination } from '../../components/Pagination';
import { SearchBox } from '../../components/SearchBox';
import { Segmented } from '../../components/Segmented';
import { TableSkeleton } from '../../components/Skeleton';
import { plural } from '../../lib/format';
import { STATUSES } from '../../lib/stages';
import { useUrlState } from '../../lib/useUrlState';
import { ContactForm } from './ContactForm';

const SORTS = ['name', 'organization', 'job_title', 'status', 'email', 'phone'] as const;
const FILTERS = ['lead', 'qualified', 'customer'] as const;
const PAGE_SIZE = 50;

const columns: Column<ContactRow>[] = [
  {
    id: 'name',
    header: 'Name',
    sortKey: 'name',
    cell: (c) => (
      <Link className="row-name" to={`/contacts/${c.id}`}>
        {c.name}
      </Link>
    ),
  },
  {
    id: 'organization',
    header: 'Organization',
    sortKey: 'organization',
    cell: (c) =>
      c.organization ? (
        <Link to={`/organizations/${c.organization.id}`}>{c.organization.name}</Link>
      ) : (
        <span className="cell-muted">No organization</span>
      ),
  },
  { id: 'job_title', header: 'Job title', sortKey: 'job_title', cell: (c) => c.job_title },
  {
    id: 'status',
    header: 'Status',
    sortKey: 'status',
    cell: (c) => <StatusBadge status={c.status} />,
  },
  {
    id: 'email',
    header: 'Email',
    sortKey: 'email',
    cell: (c) => (c.email ? <a href={`mailto:${c.email}`}>{c.email}</a> : null),
  },
  {
    id: 'phone',
    header: 'Phone',
    sortKey: 'phone',
    cell: (c) => (c.phone ? <span className="mono">{c.phone}</span> : null),
  },
];

export function ContactsPage() {
  const { state, update, toggleSort } = useUrlState<(typeof SORTS)[number], StatusKey>(
    { sort: 'name', filterKey: 'status' },
    SORTS,
    FILTERS,
  );
  const list = useContacts({
    search: state.search,
    status: state.filter || undefined,
    sort: state.sort,
    order: state.order,
    page: state.page,
    page_size: PAGE_SIZE,
  });
  const remove = useDeleteRecord('contacts');
  const [form, setForm] = useState<{ editId?: number } | null>(null);
  const [deleting, setDeleting] = useState<ContactRow | null>(null);

  return (
    <>
      <PageHeader
        title="Contacts"
        subtitle={list.data ? plural(list.data.total, 'contact') : ' '}
        actions={
          <Button variant="primary" icon={Plus} onClick={() => setForm({})}>
            Add contact
          </Button>
        }
      />
      <section className="panel table-panel">
        <div className="table-toolbar">
          <SearchBox
            label="Search contacts"
            placeholder="Search by name, email, job title or organization"
            value={state.search}
            onChange={(search) => update({ search }, { replace: true })}
          />
          <Segmented
            label="Status"
            value={state.filter || 'all'}
            options={[
              { value: 'all', label: 'All' },
              ...STATUSES.map((s) => ({ value: s.key, label: s.label })),
            ]}
            onChange={(value) => update({ filter: value === 'all' ? '' : (value as StatusKey) })}
          />
        </div>
        {list.isPending ? (
          <TableSkeleton columns={6} />
        ) : list.isError ? (
          <div className="table-error">
            <ErrorState error={list.error} what="the contacts" onRetry={() => list.refetch()} />
          </div>
        ) : list.data.items.length === 0 ? (
          state.search || state.filter ? (
            <EmptyState message="No contacts match this search." />
          ) : (
            <EmptyState
              message="No contacts yet."
              action={
                <Button variant="primary" icon={Plus} onClick={() => setForm({})}>
                  Add a contact
                </Button>
              }
            />
          )
        ) : (
          <>
            <DataTable
              label="Contacts"
              rows={list.data.items}
              columns={columns}
              rowKey={(c) => c.id}
              sort={state.sort}
              order={state.order}
              onSort={(sort) => toggleSort(sort as (typeof SORTS)[number])}
              stale={list.isPlaceholderData}
              actions={(c) => (
                <>
                  <IconButton
                    label={`Edit ${c.name}`}
                    icon={Pencil}
                    onClick={() => setForm({ editId: c.id })}
                  />
                  <IconButton
                    label={`Delete ${c.name}`}
                    icon={Trash2}
                    tone="danger"
                    onClick={() => setDeleting(c)}
                  />
                </>
              )}
            />
            <Pagination
              page={state.page}
              pageSize={PAGE_SIZE}
              total={list.data.total}
              onPage={(page) => update({ page })}
            />
          </>
        )}
      </section>
      <ContactForm open={form !== null} editId={form?.editId} onClose={() => setForm(null)} />
      <ConfirmDelete
        kind="contact"
        target={deleting}
        deleting={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={(id) => remove.mutate(id, { onSettled: () => setDeleting(null) })}
      />
    </>
  );
}
