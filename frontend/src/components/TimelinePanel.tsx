// A record page's timeline with Log activity, edit, delete and mark done.
import { Plus } from "lucide-react";
import { useState } from "react";
import { useDelete, useMarkDone, useTimeline } from "../api/hooks";
import type { TimelineEntry } from "../api/types";
import { useToast } from "../app/toast";
import { todayISO } from "../lib/rules";
import { ActivityForm } from "./ActivityForm";
import { ConfirmDialog } from "./ConfirmDialog";
import { ErrorState, Loading } from "./States";
import { Timeline } from "./Timeline";

export function TimelinePanel({ kind, id }: { kind: "contact" | "deal"; id: number }) {
  const timeline = useTimeline(kind, id);
  const markDone = useMarkDone();
  const del = useDelete("activities");
  const toast = useToast();
  const [editing, setEditing] = useState<TimelineEntry | "new" | null>(null);
  const [deleting, setDeleting] = useState<TimelineEntry | null>(null);
  const link = kind === "contact" ? { contact_id: id } : { deal_id: id };

  return (
    <section className="panel panel-pad" aria-label="Timeline">
      <div className="panel-head">
        <h2>Timeline</h2>
        <button className="btn btn-primary btn-sm" onClick={() => setEditing("new")}>
          <Plus size={15} /> Log activity
        </button>
      </div>
      {timeline.isPending ? (
        <Loading />
      ) : timeline.isError ? (
        <ErrorState error={timeline.error} />
      ) : (
        <Timeline
          entries={timeline.data}
          today={todayISO()}
          showDeal={kind === "contact"}
          onEdit={(e) => setEditing(e)}
          onDelete={(e) => setDeleting(e)}
          onToggleDone={(e, done) =>
            markDone.mutate(
              { id: e.id, done },
              { onSuccess: () => toast(done ? "Follow-up marked done" : "Follow-up reopened"), onError: (err) => toast(err.message, "error") },
            )
          }
        />
      )}
      {editing && (
        <ActivityForm link={link} activity={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />
      )}
      <ConfirmDialog
        open={deleting !== null}
        title="Delete this activity?"
        message={deleting ? `“${deleting.description}” will be deleted.` : ""}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await del.mutateAsync(deleting.id);
            toast("Activity deleted");
          } catch (e) {
            toast(e instanceof Error ? e.message : "Couldn't delete it", "error");
          }
        }}
      />
    </section>
  );
}
