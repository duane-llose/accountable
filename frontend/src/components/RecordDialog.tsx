import { Dialog } from 'radix-ui';
import { X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from './Button';

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  /** True once anything has been typed; closing then asks first. */
  dirty: boolean;
  /** The id of the form inside, so Save submits it. */
  formId: string;
  saving?: boolean;
  saveLabel?: string;
  children: ReactNode;
};

/** A centred dialog for adding and editing a record (R11). Escape, Cancel and
 * clicking outside close it without saving, and ask first if anything was
 * typed. */
export function RecordDialog({
  open,
  onClose,
  title,
  dirty,
  formId,
  saving,
  saveLabel = 'Save',
  children,
}: Props) {
  const [confirming, setConfirming] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  const keepEditing = useRef<HTMLButtonElement>(null);

  // Closing drops the question, so the dialog opens without it next time.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) setConfirming(false);
  }

  useEffect(() => {
    if (confirming) keepEditing.current?.focus();
  }, [confirming]);

  function requestClose() {
    if (saving) return;
    if (dirty) setConfirming(true);
    else onClose();
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) requestClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content
          className="dialog"
          aria-describedby={undefined}
          onEscapeKeyDown={(event) => {
            if (confirming) {
              event.preventDefault();
              setConfirming(false);
            }
          }}
        >
          <div className="dialog-head">
            <Dialog.Title className="dialog-title">{title}</Dialog.Title>
            <button type="button" className="icon-btn" aria-label="Close" onClick={requestClose}>
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="dialog-body">{children}</div>
          {confirming ? (
            <div
              className="dialog-foot dialog-confirm"
              role="alertdialog"
              aria-label="Discard changes?"
            >
              <span>Discard your changes?</span>
              <div className="dialog-actions">
                <Button ref={keepEditing} onClick={() => setConfirming(false)}>
                  Keep editing
                </Button>
                <Button variant="destructive" onClick={onClose}>
                  Discard
                </Button>
              </div>
            </div>
          ) : (
            <div className="dialog-foot">
              <div className="dialog-actions">
                <Button onClick={requestClose} disabled={saving}>
                  Cancel
                </Button>
                <Button variant="primary" type="submit" form={formId} disabled={saving}>
                  {saving ? 'Saving...' : saveLabel}
                </Button>
              </div>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
