import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Segmented } from './Segmented';

const options = [
  { value: 'all', label: 'All' },
  { value: 'open', label: 'Open' },
];

describe('Segmented', () => {
  it('chooses another option, and keeps the chosen one when it is pressed again', async () => {
    const onChange = vi.fn();
    render(<Segmented label="State" value="all" options={options} onChange={onChange} />);
    expect(screen.getByRole('radiogroup', { name: 'State' })).toBeVisible();
    expect(screen.getByRole('radio', { name: 'All' })).toBeChecked();

    await userEvent.click(screen.getByRole('radio', { name: 'All' }));
    expect(onChange).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('radio', { name: 'Open' }));
    expect(onChange).toHaveBeenCalledWith('open');
  });
});
