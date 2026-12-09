// "Delete Northwind Traders?" with what happens to linked records (R-TBL-5, R-DEL).
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { useState } from "react";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string | null; // null while the counts load
  confirmLabel?: string;
  onConfirm: () => Promise<unknown> | void;
  onClose: () => void;
}

export function ConfirmDialog({ open, title, message, confirmLabel = "Delete", onConfirm, onClose }: ConfirmDialogProps) {
  const [busy, setBusy] = useState(false);
  return (
    <AlertDialog.Root open={open} onOpenChange={(o) => !o && !busy && onClose()}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="overlay" />
        <AlertDialog.Content className="dialog">
          <AlertDialog.Title>{title}</AlertDialog.Title>
          <AlertDialog.Description className="muted">{message ?? "Checking linked records…"}</AlertDialog.Description>
          <div className="dialog-actions">
            <AlertDialog.Cancel className="btn btn-secondary" disabled={busy}>
              Cancel
            </AlertDialog.Cancel>
            <button
              className="btn btn-danger"
              disabled={busy || message === null}
              onClick={async () => {
                setBusy(true);
                try {
                  await onConfirm();
                  onClose();
                } finally {
                  setBusy(false);
                }
              }}
            >
              {confirmLabel}
            </button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
