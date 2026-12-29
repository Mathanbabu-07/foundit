import { useEffect } from 'react';
import Button from '../Button.jsx';
import { CloseIcon } from '../Icons.jsx';

export default function ConfirmDialog({
  open,
  title = 'Confirm action',
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  isBusy = false,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!open) return undefined;

    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !isBusy) {
        onCancel?.();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, isBusy, onCancel]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isBusy) {
          onCancel?.();
        }
      }}
    >
      <div
        className="modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
      >
        <div className="modal-dialog__header">
          <h2 id="confirm-dialog-title" className="modal-dialog__title">
            {title}
          </h2>
          <button
            type="button"
            className="modal-dialog__close"
            aria-label="Close dialog"
            disabled={isBusy}
            onClick={onCancel}
          >
            <CloseIcon size={18} />
          </button>
        </div>

        {description ? <p className="modal-dialog__body">{description}</p> : null}

        <div className="modal-dialog__actions">
          <Button variant="outline" size="sm" disabled={isBusy} onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button
            variant={destructive ? 'destructive' : 'primary'}
            size="sm"
            disabled={isBusy}
            onClick={onConfirm}
          >
            {isBusy ? 'Processing...' : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
