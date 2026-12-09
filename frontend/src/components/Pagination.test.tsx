import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Pagination } from './Pagination';

describe('Pagination', () => {
  it('shows the rows on this page and moves either way', async () => {
    const onPage = vi.fn();
    render(<Pagination page={2} pageSize={50} total={4812} onPage={onPage} />);
    expect(screen.getByText('51–100 of 4,812')).toBeVisible();
    expect(screen.getByText('Page 2 of 97')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Previous page' }));
    expect(onPage).toHaveBeenLastCalledWith(1);
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(onPage).toHaveBeenLastCalledWith(3);
  });

  it('shows one empty page when there are no rows', () => {
    render(<Pagination page={1} pageSize={50} total={0} onPage={() => {}} />);
    expect(screen.getByText('0–0 of 0')).toBeVisible();
    expect(screen.getByText('Page 1 of 1')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
  });
});
