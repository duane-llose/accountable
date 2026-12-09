import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockApi, renderWithProviders } from '../test/render';
import { ConfirmDelete } from './ConfirmDelete';

afterEach(() => vi.unstubAllGlobals());

const call = { id: 12, name: 'the call' };

describe('ConfirmDelete', () => {
  it('asks about an activity without loading any counts', async () => {
    const api = mockApi({});
    const onConfirm = vi.fn();
    renderWithProviders(
      <ConfirmDelete kind="activity" target={call} onCancel={() => {}} onConfirm={onConfirm} />,
    );
    const dialog = screen.getByRole('alertdialog', { name: 'Delete the call?' });
    expect(within(dialog).getByText('This activity will be deleted.')).toBeVisible();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(onConfirm).toHaveBeenCalledWith(12);
    expect(api.calls).toHaveLength(0);
  });

  it('waits for the counts before deleting is allowed', () => {
    vi.stubGlobal('fetch', () => new Promise(() => {}));
    renderWithProviders(
      <ConfirmDelete
        kind="deal"
        target={{ id: 7, name: 'Fleet tracking' }}
        onCancel={() => {}}
        onConfirm={() => {}}
      />,
    );
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled();
    expect(screen.queryByText("This can't be undone.")).not.toBeInTheDocument();
  });

  it('cannot be closed or confirmed again while deleting', async () => {
    const onCancel = vi.fn();
    renderWithProviders(
      <ConfirmDelete
        kind="activity"
        target={call}
        deleting
        onCancel={onCancel}
        onConfirm={() => {}}
      />,
    );
    expect(screen.getByRole('button', { name: 'Deleting...' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    await userEvent.keyboard('{Escape}');
    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.getByRole('alertdialog')).toBeVisible();
  });

  it('is closed with no target', () => {
    renderWithProviders(
      <ConfirmDelete kind="activity" target={null} onCancel={() => {}} onConfirm={() => {}} />,
    );
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
});
