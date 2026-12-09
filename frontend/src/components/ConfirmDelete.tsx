import { AlertDialog } from 'radix-ui';
import { useDeleteImpact } from '../api/hooks';
import type { RecordKind as ApiKind } from '../api/keys';
import { deleteSentences, deleteTitle, type RecordKind } from '../lib/deleteWording';
import { Skeleton } from './Skeleton';

type Props = {
  kind: RecordKind;
  /** The record to delete, or null when the dialog is closed. */
  target: { id: number; name: string } | null;
  onCancel: () => void;
  onConfirm: (id: number) => void;
  deleting?: boolean;
};

const apiKind: Record<Exclude<RecordKind, 'activity'>, ApiKind> = {
  organization: 'organizations',
  contact: 'contacts',
  deal: 'deals',
};

/** Asks before deleting, and says what will happen to linked records, with
 * real counts (R15). */
export function ConfirmDelete({ kind, target, onCancel, onConfirm, deleting }: Props) {
  const impact = useDeleteImpact(
    kind === 'activity' ? 'deals' : apiKind[kind],
    kind === 'activity' ? null : (target?.id ?? null),
  );
  const loading = kind !== 'activity' && impact.isPending;
  const sentences = deleteSentences(kind, impact.data);

  return (
    <AlertDialog.Root
      open={target !== null}
      onOpenChange={(open) => (!open && !deleting ? onCancel() : undefined)}
    >
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="dialog-overlay" />
        <AlertDialog.Content className="dialog dialog-small">
          <AlertDialog.Title className="dialog-title">
            {target ? deleteTitle(target.name) : ''}
          </AlertDialog.Title>
          <AlertDialog.Description asChild>
            <div className="dialog-body delete-body">
              {loading ? (
                <Skeleton width="80%" />
              ) : (
                <>
                  {sentences.map((s) => (
                    <p key={s}>{s}</p>
                  ))}
                  <p className="muted">This can&apos;t be undone.</p>
                </>
              )}
            </div>
          </AlertDialog.Description>
          <div className="dialog-foot">
            <div className="dialog-actions">
              <AlertDialog.Cancel className="btn btn-secondary" disabled={deleting}>
                Cancel
              </AlertDialog.Cancel>
              <AlertDialog.Action
                className="btn btn-destructive"
                disabled={deleting || loading}
                onClick={(event) => {
                  event.preventDefault();
                  if (target) onConfirm(target.id);
                }}
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </AlertDialog.Action>
            </div>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
