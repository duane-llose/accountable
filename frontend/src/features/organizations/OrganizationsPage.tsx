import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useDeleteRecord, useOrganizations } from '../../api/hooks';
import type { OrganizationRow } from '../../api/types';
import { Button } from '../../components/Button';
import { ConfirmDelete } from '../../components/ConfirmDelete';
import { DataTable, type Column } from '../../components/DataTable';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { IconButton } from '../../components/IconButton';
import { Money } from '../../components/Money';
import { PageHeader } from '../../components/PageHeader';
import { Pagination } from '../../components/Pagination';
import { SearchBox } from '../../components/SearchBox';
import { TableSkeleton } from '../../components/Skeleton';
import { count, plural } from '../../lib/format';
import { useUrlState } from '../../lib/useUrlState';
import { websiteHref, websiteLabel } from '../../lib/website';
import { OrganizationForm } from './OrganizationForm';

const SORTS = ['name', 'industry', 'website', 'contacts', 'open_deals', 'open_pipeline'] as const;
const PAGE_SIZE = 50;

const columns: Column<OrganizationRow>[] = [
  {
    id: 'name',
    header: 'Name',
    sortKey: 'name',
    cell: (o) => (
      <Link className="row-name" to={`/organizations/${o.id}`}>
        {o.name}
      </Link>
    ),
  },
  {
    id: 'industry',
    header: 'Industry',
    sortKey: 'industry',
    cell: (o) => o.industry ?? <span className="cell-muted">None</span>,
  },
  {
    id: 'website',
    header: 'Website',
    sortKey: 'website',
    cell: (o) =>
      o.website ? (
        <a href={websiteHref(o.website)} target="_blank" rel="noreferrer">
          {websiteLabel(o.website)}
        </a>
      ) : null,
  },
  {
    id: 'contacts',
    header: 'Contacts',
    sortKey: 'contacts',
    align: 'right',
    cell: (o) => count(o.contact_count),
  },
  {
    id: 'open_deals',
    header: 'Open deals',
    sortKey: 'open_deals',
    align: 'right',
    cell: (o) => count(o.open_deal_count),
  },
  {
    id: 'open_pipeline',
    header: 'Open pipeline (USD)',
    sortKey: 'open_pipeline',
    align: 'right',
    cell: (o) => <Money cents={o.open_pipeline_cents} />,
  },
];

export function OrganizationsPage() {
  const { state, update, toggleSort } = useUrlState({ sort: 'name' }, SORTS);
  const list = useOrganizations({
    search: state.search,
    sort: state.sort,
    order: state.order,
    page: state.page,
    page_size: PAGE_SIZE,
  });
  const remove = useDeleteRecord('organizations');
  const [form, setForm] = useState<{ editId?: number } | null>(null);
  const [deleting, setDeleting] = useState<OrganizationRow | null>(null);

  return (
    <>
      <PageHeader
        title="Organizations"
        subtitle={list.data ? plural(list.data.total, 'organization') : ' '}
        actions={
          <Button variant="primary" icon={Plus} onClick={() => setForm({})}>
            Add organization
          </Button>
        }
      />
      <section className="panel table-panel">
        <div className="table-toolbar">
          <SearchBox
            label="Search organizations"
            placeholder="Search by name, website or industry"
            value={state.search}
            onChange={(search) => update({ search }, { replace: true })}
          />
        </div>
        {list.isPending ? (
          <TableSkeleton columns={6} />
        ) : list.isError ? (
          <div className="table-error">
            <ErrorState
              error={list.error}
              what="the organizations"
              onRetry={() => list.refetch()}
            />
          </div>
        ) : list.data.items.length === 0 ? (
          state.search ? (
            <EmptyState message={`No organizations match "${state.search}".`} />
          ) : (
            <EmptyState
              message="No organizations yet."
              action={
                <Button variant="primary" icon={Plus} onClick={() => setForm({})}>
                  Add an organization
                </Button>
              }
            />
          )
        ) : (
          <>
            <DataTable
              label="Organizations"
              rows={list.data.items}
              columns={columns}
              rowKey={(o) => o.id}
              sort={state.sort}
              order={state.order}
              onSort={(sort) => toggleSort(sort as (typeof SORTS)[number])}
              stale={list.isPlaceholderData}
              actions={(o) => (
                <>
                  <IconButton
                    label={`Edit ${o.name}`}
                    icon={Pencil}
                    onClick={() => setForm({ editId: o.id })}
                  />
                  <IconButton
                    label={`Delete ${o.name}`}
                    icon={Trash2}
                    tone="danger"
                    onClick={() => setDeleting(o)}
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
      <OrganizationForm open={form !== null} editId={form?.editId} onClose={() => setForm(null)} />
      <ConfirmDelete
        kind="organization"
        target={deleting}
        deleting={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={(id) => remove.mutate(id, { onSettled: () => setDeleting(null) })}
      />
    </>
  );
}
