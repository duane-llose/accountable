import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SearchBox } from './SearchBox';

describe('SearchBox', () => {
  it('reports the text a moment after the last key', async () => {
    const onChange = vi.fn();
    render(<SearchBox label="Search deals" value="" onChange={onChange} />);
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search deals' }), 'acme');
    expect(onChange).not.toHaveBeenCalledWith('acme');
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith('acme'));
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('reports at once on Enter', async () => {
    const onChange = vi.fn();
    render(<SearchBox label="Search deals" value="" onChange={onChange} delay={10_000} />);
    await userEvent.type(screen.getByRole('searchbox'), 'acme{Enter}');
    expect(onChange).toHaveBeenCalledWith('acme');
  });

  it('clears the search with its button', async () => {
    const onChange = vi.fn();
    render(<SearchBox label="Search deals" value="acme" onChange={onChange} />);
    expect(screen.getByRole('searchbox')).toHaveValue('acme');
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(onChange).toHaveBeenCalledWith('');
    expect(screen.getByRole('searchbox')).toHaveValue('');
    expect(screen.queryByRole('button', { name: 'Clear search' })).not.toBeInTheDocument();
  });

  it('follows a value changed from outside, such as Back in the browser', () => {
    const { rerender } = render(<SearchBox label="Search" value="acme" onChange={() => {}} />);
    rerender(<SearchBox label="Search" value="birch" onChange={() => {}} />);
    expect(screen.getByRole('searchbox')).toHaveValue('birch');
    expect(screen.getByRole('searchbox')).toHaveAttribute('placeholder', 'Search');
  });
});
