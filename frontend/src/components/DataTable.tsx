import {
  flexRender,
  tableFeatures,
  useTable,
  type ColumnDef,
  type RowData,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';

export type Column<T> = {
  id: string;
  header: string;
  /** The API's sort key, if the column can be sorted. */
  sortKey?: string;
  align?: 'left' | 'right';
  width?: string;
  /** Longer values end in an ellipsis (the default is 280px). */
  maxWidth?: number;
  cell: (row: T) => ReactNode;
};

type Props<T> = {
  label: string;
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string | number;
  sort: string;
  order: 'asc' | 'desc';
  onSort: (sortKey: string) => void;
  actions?: (row: T) => ReactNode;
  /** True while a new page, sort or search is loading over the old rows. */
  stale?: boolean;
};

// No client features: sorting, searching and paging are the API's.
const features = tableFeatures({});

type Def<T extends RowData> = ColumnDef<typeof features, T>;

/** A table in TanStack Table's server mode: sorting, searching and paging are
 * done by the API, and this draws the rows and the sortable headings. */
export function DataTable<T extends RowData>({
  label,
  rows,
  columns,
  rowKey,
  sort,
  order,
  onSort,
  actions,
  stale,
}: Props<T>) {
  const columnDefs = useMemo<Def<T>[]>(
    () => [
      ...columns.map((column): Def<T> => ({
        id: column.id,
        header: column.header,
        cell: ({ row }) => column.cell(row.original),
        meta: column,
      })),
      ...(actions
        ? [
            {
              id: 'actions',
              header: 'Actions',
              cell: ({ row }) => <div className="row-actions">{actions(row.original)}</div>,
              meta: {
                id: 'actions',
                header: 'Actions',
                align: 'right',
                width: '96px',
              } as Column<T>,
            } satisfies Def<T>,
          ]
        : []),
    ],
    [columns, actions],
  );

  const table = useTable({
    features,
    data: rows,
    columns: columnDefs,
    getRowId: (row) => String(rowKey(row)),
  });

  return (
    <table
      className={['data-table', stale ? 'is-stale' : ''].filter(Boolean).join(' ')}
      aria-label={label}
      aria-busy={stale || undefined}
    >
      <thead>
        {table.getHeaderGroups().map((group) => (
          <tr key={group.id}>
            {group.headers.map((header) => {
              const meta = header.column.columnDef.meta as Column<T>;
              const sorted = meta.sortKey && meta.sortKey === sort ? order : null;
              return (
                <th
                  key={header.id}
                  scope="col"
                  style={meta.width ? { width: meta.width } : undefined}
                  className={meta.align === 'right' ? 'align-right' : undefined}
                  aria-sort={
                    sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined
                  }
                >
                  {meta.id === 'actions' ? (
                    <span className="sr-only">Actions</span>
                  ) : meta.sortKey ? (
                    <button
                      type="button"
                      className="sort-btn"
                      onClick={() => onSort(meta.sortKey!)}
                    >
                      <span className="sort-label">
                        {flexRender(header.column.columnDef.header, header.getContext())}
                      </span>
                      <span
                        className={['sort-arrow', sorted ? 'is-on' : ''].join(' ')}
                        aria-hidden="true"
                      >
                        {sorted === 'desc' ? <ArrowDown size={13} /> : <ArrowUp size={13} />}
                      </span>
                    </button>
                  ) : (
                    flexRender(header.column.columnDef.header, header.getContext())
                  )}
                </th>
              );
            })}
          </tr>
        ))}
      </thead>
      <tbody>
        {table.getRowModel().rows.map((row) => (
          <tr key={row.id}>
            {row.getAllCells().map((cell) => {
              const meta = cell.column.columnDef.meta as Column<T>;
              return (
                <td
                  key={cell.id}
                  className={meta.align === 'right' ? 'align-right' : undefined}
                  style={meta.maxWidth ? { maxWidth: meta.maxWidth } : undefined}
                >
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
