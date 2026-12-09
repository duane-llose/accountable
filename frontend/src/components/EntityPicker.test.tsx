import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { EntityPicker, type PickerOption } from './EntityPicker';

const OPTIONS: PickerOption[] = [
  { id: 1, name: 'Acme Freight', detail: 'Logistics' },
  { id: 2, name: 'Birch Retail' },
  { id: 3, name: 'Cedar Labs' },
];

function useOptions(q: string) {
  return {
    data: OPTIONS.filter((o) => o.name.toLowerCase().includes(q.toLowerCase())),
    isFetching: false,
  };
}

function Picker({
  initial = null,
  noneLabel,
  onChange = () => {},
}: {
  initial?: PickerOption | null;
  noneLabel?: string;
  onChange?: (value: PickerOption | null) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <EntityPicker
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
      useOptions={useOptions}
      placeholder="Pick an organization"
      noneLabel={noneLabel}
    />
  );
}

async function open() {
  await userEvent.click(screen.getByRole('combobox'));
  const search = await screen.findByRole('textbox', { name: 'Search' });
  await userEvent.click(search);
  return search;
}

describe('EntityPicker', () => {
  it('shows the placeholder until something is picked', () => {
    render(<Picker />);
    expect(screen.getByRole('combobox')).toHaveTextContent('Pick an organization');
    expect(screen.getByRole('combobox')).toHaveAttribute('aria-expanded', 'false');
  });

  it('lists the options with their details and picks one by clicking', async () => {
    const onChange = vi.fn();
    render(<Picker onChange={onChange} />);
    await open();
    expect(screen.getAllByRole('option')).toHaveLength(3);
    expect(screen.getByText('Logistics')).toBeVisible();
    await userEvent.click(screen.getByRole('option', { name: /Birch Retail/ }));
    expect(onChange).toHaveBeenCalledWith(OPTIONS[1]);
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
    expect(screen.getByRole('combobox')).toHaveTextContent('Birch Retail');
  });

  it('narrows the options as you type, and says when nothing matches', async () => {
    render(<Picker />);
    const search = await open();
    await userEvent.type(search, 'ced');
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(1));
    expect(screen.getByRole('option', { name: 'Cedar Labs' })).toBeVisible();
    await userEvent.type(search, 'zz');
    expect(await screen.findByText('No matches')).toBeVisible();
  });

  it('moves through the options with the arrow keys and picks with Enter', async () => {
    const onChange = vi.fn();
    render(<Picker onChange={onChange} />);
    const search = await open();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{ArrowUp}');
    expect(search).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('option', { name: 'Birch Retail' }).id,
    );
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    expect(search).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('option', { name: /Acme Freight/ }).id,
    );
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(onChange).toHaveBeenCalledWith(OPTIONS[1]);
  });

  it('marks the option that is picked, and can clear it with the none option', async () => {
    const onChange = vi.fn();
    render(<Picker initial={OPTIONS[0]} noneLabel="No organization" onChange={onChange} />);
    await open();
    expect(screen.getByRole('option', { name: /Acme Freight/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('option', { name: 'No organization' })).toHaveAttribute(
      'aria-selected',
      'false',
    );
    await userEvent.hover(screen.getByRole('option', { name: 'Cedar Labs' }));
    await userEvent.click(screen.getByRole('option', { name: 'No organization' }));
    expect(onChange).toHaveBeenCalledWith(null);
    expect(screen.getByRole('combobox')).toHaveTextContent('Pick an organization');
  });

  it('does nothing on Enter when there are no options', async () => {
    const onChange = vi.fn();
    render(<Picker onChange={onChange} />);
    const search = await open();
    await userEvent.type(search, 'zz');
    await screen.findByText('No matches');
    await userEvent.keyboard('{Enter}');
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('listbox')).toBeVisible();
  });
});
