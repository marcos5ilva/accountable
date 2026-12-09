// Form panel from the right (spec 4.3). Escape closes; unsaved changes ask first.
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useState, type ReactNode } from "react";

export interface SidePanelProps {
  open: boolean;
  title: string;
  dirty?: boolean;
  onClose: () => void;
  children: ReactNode;
  footer: ReactNode;
}

export function SidePanel({ open, title, dirty = false, onClose, children, footer }: SidePanelProps) {
  const [asking, setAsking] = useState(false);
  const requestClose = () => {
    if (dirty) setAsking(true);
    else close();
  };
  const close = () => {
    setAsking(false);
    onClose();
  };
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && requestClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          className="sheet"
          aria-describedby={undefined}
          onEscapeKeyDown={(e) => {
            if (dirty) {
              e.preventDefault();
              setAsking(true);
            }
          }}
          onPointerDownOutside={(e) => {
            if (dirty) {
              e.preventDefault();
              setAsking(true);
            }
          }}
        >
          <div className="sheet-head">
            <Dialog.Title>{title}</Dialog.Title>
            <button type="button" className="icon-btn" aria-label="Close" onClick={requestClose}>
              <X size={18} />
            </button>
          </div>
          {asking && (
            <div className="discard" role="alertdialog" aria-label="Unsaved changes">
              <span>You have unsaved changes. Discard them?</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAsking(false)}>
                Keep editing
              </button>
              <button type="button" className="btn btn-danger btn-sm" onClick={close}>
                Discard
              </button>
            </div>
          )}
          <div className="sheet-body">{children}</div>
          <div className="sheet-foot">{footer}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
