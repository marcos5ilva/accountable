import { useState } from "react";
import { fetchDeleteImpact, useDelete } from "../api/hooks";
import { useToast } from "../app/toast";
import { impactSentence, type DeletableKind } from "../lib/impact";
import { ConfirmDialog } from "./ConfirmDialog";

const NOUN: Record<DeletableKind, string> = { organizations: "Organization", contacts: "Contact", deals: "Deal" };

/** ask(id, name) opens the delete dialog with linked-record counts; render `dialog`. */
export function useDeleteFlow(kind: DeletableKind, onDeleted?: (id: number) => void) {
  const [target, setTarget] = useState<{ id: number; name: string } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const del = useDelete(kind);
  const toast = useToast();

  const ask = (id: number, name: string) => {
    setTarget({ id, name });
    setMessage(null);
    fetchDeleteImpact(kind, id).then(
      (counts) => setMessage(impactSentence(kind, counts)),
      (e: Error) => {
        setTarget(null);
        toast(e.message, "error");
      },
    );
  };

  const dialog = (
    <ConfirmDialog
      open={target !== null}
      title={`Delete ${target?.name ?? ""}?`}
      message={message}
      onClose={() => setTarget(null)}
      onConfirm={async () => {
        if (!target) return;
        try {
          await del.mutateAsync(target.id);
          toast(`${NOUN[kind]} deleted`);
          onDeleted?.(target.id);
        } catch (e) {
          toast(e instanceof Error ? e.message : "Couldn't delete it", "error");
        }
      }}
    />
  );
  return { ask, dialog };
}
