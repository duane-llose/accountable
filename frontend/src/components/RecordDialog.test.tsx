import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { RecordDialog } from './RecordDialog';

function Harness({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('');
  return (
    <RecordDialog open title="Add organization" dirty={name !== ''} formId="f" onClose={onClose}>
      <form id="f">
        <label>
          Name <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
      </form>
    </RecordDialog>
  );
}

describe('RecordDialog', () => {
  it('closes an untouched dialog on Escape', async () => {
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('asks first when something was typed', async () => {
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    await userEvent.type(screen.getByLabelText('Name'), 'Acme');
    await userEvent.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText('Discard your changes?')).toBeVisible();

    await userEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(screen.queryByText('Discard your changes?')).toBeNull();
    expect(screen.getByLabelText('Name')).toHaveValue('Acme');

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await userEvent.click(screen.getByRole('button', { name: 'Discard' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
