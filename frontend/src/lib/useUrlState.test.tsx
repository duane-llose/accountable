import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';
import { useUrlState } from './useUrlState';

const sorts = ['name', 'status'] as const;
const filters = ['lead', 'customer'] as const;

function setup(initial = '/contacts') {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[initial]}>{children}</MemoryRouter>
  );
  return renderHook(
    () => {
      const table = useUrlState({ sort: 'name', filterKey: 'status' }, sorts, filters);
      const location = useLocation();
      return { ...table, location };
    },
    { wrapper },
  );
}

describe('useUrlState', () => {
  it('uses the defaults with an empty query string', () => {
    const { result } = setup();
    expect(result.current.state).toEqual({
      search: '',
      sort: 'name',
      order: 'asc',
      page: 1,
      filter: '',
    });
    expect(result.current.location.search).toBe('');
  });

  it('reads search, sort, filter and page from the query string', () => {
    const { result } = setup('/contacts?search=kerr&sort=status&order=desc&page=3&status=lead');
    expect(result.current.state).toEqual({
      search: 'kerr',
      sort: 'status',
      order: 'desc',
      page: 3,
      filter: 'lead',
    });
  });

  it('ignores values that are not allowed', () => {
    const { result } = setup('/contacts?sort=evil&order=up&page=-2&status=vip');
    expect(result.current.state).toEqual({
      search: '',
      sort: 'name',
      order: 'asc',
      page: 1,
      filter: '',
    });
  });

  it('writes changes back, leaving defaults out', () => {
    const { result } = setup();
    act(() => result.current.update({ search: 'nadia', filter: 'customer' }));
    expect(result.current.location.search).toBe('?search=nadia&status=customer');
    act(() => result.current.update({ page: 2 }));
    expect(result.current.state.page).toBe(2);
    act(() => result.current.update({ search: 'tom' }));
    expect(result.current.state.page).toBe(1);
    expect(new URLSearchParams(result.current.location.search).get('page')).toBeNull();
  });

  it('sorts ascending, then descending', () => {
    const { result } = setup();
    act(() => result.current.toggleSort('status'));
    expect(result.current.state).toMatchObject({ sort: 'status', order: 'asc' });
    act(() => result.current.toggleSort('status'));
    expect(result.current.state).toMatchObject({ sort: 'status', order: 'desc' });
    act(() => result.current.toggleSort('name'));
    expect(result.current.location.search).toBe('');
  });
});
