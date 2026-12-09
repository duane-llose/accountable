import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useDeals, useDeleteRecord } from '../../api/hooks';
import type { Deal } from '../../api/types';
import { StageBadge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { ConfirmDelete } from '../../components/ConfirmDelete';
import { DataTable, type Column } from '../../components/DataTable';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { IconButton } from '../../components/IconButton';
import { CloseDate } from '../../components/CloseDate';
import { Money } from '../../components/Money';
import { PageHeader } from '../../components/PageHeader';
import { Pagination } from '../../components/Pagination';
import { SearchBox } from '../../components/SearchBox';
import { Segmented } from '../../components/Segmented';
import { TableSkeleton } from '../../components/Skeleton';
import { percent, plural } from '../../lib/format';
import { useUrlState } from '../../lib/useUrlState';
import { DealForm } from './DealForm';

const SORTS = [
  'name',
  'organization',
  'contact',
  'stage',
  'value',
  'probability',
  'expected',
  'close_date',
] as const;
const STATES = ['open', 'won', 'lost'] as const;
type State = (typeof STATES)[number];
const PAGE_SIZE = 50;

const columns: Column<Deal>[] = [
  {
    id: 'name',
    header: 'Name',
    sortKey: 'name',
    maxWidth: 220,
    cell: (d) => (
      <Link className="row-name" to={`/deals/${d.id}`}>
        {d.name}
      </Link>
    ),
  },
  {
    id: 'organization',
    header: 'Organization',
    sortKey: 'organization',
    maxWidth: 170,
    cell: (d) => <Link to={`/organizations/${d.organization.id}`}>{d.organization.name}</Link>,
  },
  {
    id: 'contact',
    header: 'Main contact',
    sortKey: 'contact',
    maxWidth: 140,
    cell: (d) =>
      d.contact ? (
        <Link to={`/contacts/${d.contact.id}`}>{d.contact.name}</Link>
      ) : (
        <span className="cell-muted">No main contact</span>
      ),
  },
  { id: 'stage', header: 'Stage', sortKey: 'stage', cell: (d) => <StageBadge stage={d.stage} /> },
  {
    id: 'value',
    header: 'Value (USD)',
    sortKey: 'value',
    align: 'right',
    cell: (d) => <Money cents={d.value_cents} />,
  },
  {
    id: 'probability',
    header: 'Probability',
    sortKey: 'probability',
    align: 'right',
    cell: (d) => percent(d.probability),
  },
  {
    id: 'expected',
    header: 'Expected revenue',
    sortKey: 'expected',
    align: 'right',
    cell: (d) => <Money cents={d.expected_cents} />,
  },
  {
    id: 'close_date',
    header: 'Close date',
    sortKey: 'close_date',
    align: 'right',
    cell: (d) => <CloseDate deal={d} />,
  },
];

export function DealsPage() {
  const { state, update, toggleSort } = useUrlState<(typeof SORTS)[number], State>(
    { sort: 'close_date', filterKey: 'state' },
    SORTS,
    STATES,
  );
  const list = useDeals({
    search: state.search,
    state: state.filter || undefined,
    sort: state.sort,
    order: state.order,
    page: state.page,
    page_size: PAGE_SIZE,
  });
  const remove = useDeleteRecord('deals');
  const [form, setForm] = useState<{ editId?: number } | null>(null);
  const [deleting, setDeleting] = useState<Deal | null>(null);

  return (
    <>
      <PageHeader
        title="Deals"
        subtitle={list.data ? plural(list.data.total, 'deal') : ' '}
        actions={
          <Button variant="primary" icon={Plus} onClick={() => setForm({})}>
            Add deal
          </Button>
        }
      />
      <section className="panel table-panel">
        <div className="table-toolbar">
          <SearchBox
            label="Search deals"
            placeholder="Search by name, organization or contact"
            value={state.search}
            onChange={(search) => update({ search }, { replace: true })}
          />
          <Segmented
            label="Deals to show"
            value={state.filter || 'all'}
            options={[
              { value: 'all', label: 'All' },
              { value: 'open', label: 'Open' },
              { value: 'won', label: 'Won' },
              { value: 'lost', label: 'Lost' },
            ]}
            onChange={(value) => update({ filter: value === 'all' ? '' : (value as State) })}
          />
        </div>
        {list.isPending ? (
          <TableSkeleton columns={8} />
        ) : list.isError ? (
          <div className="table-error">
            <ErrorState error={list.error} what="the deals" onRetry={() => list.refetch()} />
          </div>
        ) : list.data.items.length === 0 ? (
          state.search || state.filter ? (
            <EmptyState message="No deals match this search." />
          ) : (
            <EmptyState
              message="No deals yet."
              action={
                <Button variant="primary" icon={Plus} onClick={() => setForm({})}>
                  Add a deal
                </Button>
              }
            />
          )
        ) : (
          <>
            <DataTable
              label="Deals"
              rows={list.data.items}
              columns={columns}
              rowKey={(d) => d.id}
              sort={state.sort}
              order={state.order}
              onSort={(sort) => toggleSort(sort as (typeof SORTS)[number])}
              stale={list.isPlaceholderData}
              actions={(d) => (
                <>
                  <IconButton
                    label={`Edit ${d.name}`}
                    icon={Pencil}
                    onClick={() => setForm({ editId: d.id })}
                  />
                  <IconButton
                    label={`Delete ${d.name}`}
                    icon={Trash2}
                    tone="danger"
                    onClick={() => setDeleting(d)}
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
      <DealForm open={form !== null} editId={form?.editId} onClose={() => setForm(null)} />
      <ConfirmDelete
        kind="deal"
        target={deleting}
        deleting={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={(id) => remove.mutate(id, { onSettled: () => setDeleting(null) })}
      />
    </>
  );
}
