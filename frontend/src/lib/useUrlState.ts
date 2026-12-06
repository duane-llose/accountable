/** Search, sort, filter and page kept in the URL's query string (R10), so a
 * refresh keeps them. Values equal to their defaults are left out of the URL. */
import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';

export type TableState<Sort extends string, Filter extends string> = {
  search: string;
  sort: Sort;
  order: 'asc' | 'desc';
  page: number;
  filter: Filter | '';
};

export type TableDefaults<Sort extends string> = {
  sort: Sort;
  order?: 'asc' | 'desc';
  /** The query-string name of the table's filter, such as `status` or `state`. */
  filterKey?: string;
};

export function useUrlState<Sort extends string, Filter extends string = never>(
  defaults: TableDefaults<Sort>,
  allowedSorts: readonly Sort[],
  allowedFilters: readonly Filter[] = [],
) {
  const [params, setParams] = useSearchParams();
  const defaultOrder = defaults.order ?? 'asc';
  const filterKey = defaults.filterKey ?? 'filter';

  const state = useMemo<TableState<Sort, Filter>>(() => {
    const sort = params.get('sort') as Sort | null;
    const order = params.get('order');
    const page = Number(params.get('page') ?? '1');
    const filter = params.get(filterKey) as Filter | null;
    return {
      search: params.get('search') ?? '',
      sort: sort && allowedSorts.includes(sort) ? sort : defaults.sort,
      order: order === 'asc' || order === 'desc' ? order : defaultOrder,
      page: Number.isInteger(page) && page > 0 ? page : 1,
      filter: filter && allowedFilters.includes(filter) ? filter : '',
    };
  }, [params, allowedSorts, allowedFilters, defaults.sort, defaultOrder, filterKey]);

  const update = useCallback(
    (changes: Partial<TableState<Sort, Filter>>, options: { replace?: boolean } = {}) => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          const merged = { ...readState(current), ...changes };
          // Anything but a page change starts again from the first page.
          if (!('page' in changes)) merged.page = 1;
          setOrDelete(next, 'search', merged.search.trim(), '');
          setOrDelete(next, 'sort', merged.sort, defaults.sort);
          setOrDelete(next, 'order', merged.order, defaultOrder);
          setOrDelete(next, 'page', String(merged.page), '1');
          setOrDelete(next, filterKey, merged.filter, '');
          return next;
        },
        { replace: options.replace },
      );

      function readState(current: URLSearchParams) {
        return {
          search: current.get('search') ?? '',
          sort: (current.get('sort') as Sort) ?? defaults.sort,
          order: (current.get('order') as 'asc' | 'desc') ?? defaultOrder,
          page: Number(current.get('page') ?? '1'),
          filter: (current.get(filterKey) as Filter) ?? '',
        };
      }
    },
    [setParams, defaults.sort, defaultOrder, filterKey],
  );

  /** Clicking a heading: ascending first, then descending (R6). */
  const toggleSort = useCallback(
    (sort: Sort) => {
      const order = state.sort === sort && state.order === 'asc' ? 'desc' : 'asc';
      update({ sort, order });
    },
    [state.sort, state.order, update],
  );

  return { state, update, toggleSort };
}

function setOrDelete(params: URLSearchParams, key: string, value: string, fallback: string) {
  if (value === fallback || value === '') params.delete(key);
  else params.set(key, value);
}
