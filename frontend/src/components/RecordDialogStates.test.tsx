import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { RecordDialog } from './RecordDialog';

function dialog(props: Partial<Parameters<typeof RecordDialog>[0]> = {}) {
  return (
    <RecordDialog open title="Edit deal" dirty={false} formId="f" onClose={() => {}} {...props}>
      <form id="f" />
    </RecordDialog>
  );
}

describe('RecordDialog', () => {
  it('Escape while asking to discard goes back to editing', async () => {
    const onClose = vi.fn();
    render(dialog({ dirty: true, onClose }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('alertdialog', { name: 'Discard changes?' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Keep editing' })).toHaveFocus();

    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Edit deal' })).toBeVisible();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('Keep editing goes back to the form, and Discard closes', async () => {
    const onClose = vi.fn();
    render(dialog({ dirty: true, onClose }));
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    await userEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(screen.getByRole('button', { name: 'Save' })).toBeVisible();

    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    await userEvent.click(screen.getByRole('button', { name: 'Discard' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("can't be closed while saving", async () => {
    const onClose = vi.fn();
    render(dialog({ saving: true, onClose, saveLabel: 'Add' }));
    expect(screen.getByRole('button', { name: 'Saving...' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('opens again without the discard question', async () => {
    const { rerender } = render(dialog({ dirty: true }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    rerender(dialog({ dirty: true, open: false }));
    rerender(dialog({ dirty: true, open: true }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Save' })).toBeVisible();
  });
});
