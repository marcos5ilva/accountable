import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useContacts } from "../../api/hooks";
import type { Contact } from "../../api/types";
import { DataTable } from "../../components/DataTable";
import { PageHead } from "../../components/PageHead";
import { ErrorState, Loading } from "../../components/States";
import { useDeleteFlow } from "../../components/useDeleteFlow";
import { STATUSES, STATUS_LABEL, type Status } from "../../lib/stages";
import { contactColumns } from "./columns";
import { ContactForm } from "./ContactForm";

/** All / Lead / Qualified / Customer, each with its count (R-CON-2). */
export function StatusFilter({ contacts, value, onChange }: { contacts: Contact[]; value: Status | "all"; onChange: (s: Status | "all") => void }) {
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: contacts.length, lead: 0, qualified: 0, customer: 0 };
    for (const x of contacts) c[x.status] += 1;
    return c;
  }, [contacts]);
  return (
    <div className="segmented" role="group" aria-label="Filter by status">
      {(["all", ...STATUSES] as const).map((s) => (
        <button key={s} type="button" aria-pressed={value === s} onClick={() => onChange(s)}>
          {s === "all" ? "All" : STATUS_LABEL[s]} <span className="count">{counts[s]}</span>
        </button>
      ))}
    </div>
  );
}

export function ContactsPage() {
  const contacts = useContacts();
  const navigate = useNavigate();
  const [status, setStatus] = useState<Status | "all">("all");
  const [editing, setEditing] = useState<Contact | "new" | null>(null);
  const del = useDeleteFlow("contacts");
  const shown = useMemo(
    () => (status === "all" ? contacts.data ?? [] : (contacts.data ?? []).filter((c) => c.status === status)),
    [contacts.data, status],
  );

  return (
    <>
      <PageHead
        title="Contacts"
        actions={
          <button className="btn btn-primary" onClick={() => setEditing("new")}>
            <Plus size={16} /> Add contact
          </button>
        }
      />
      {contacts.isPending ? (
        <Loading />
      ) : contacts.isError ? (
        <ErrorState error={contacts.error} />
      ) : (
        <DataTable
          data={shown}
          columns={contactColumns}
          getRowId={(c) => String(c.id)}
          rowLabel={(c) => c.name}
          noun={["contact", "contacts"]}
          filters={<StatusFilter contacts={contacts.data} value={status} onChange={setStatus} />}
          onRowClick={(c) => navigate(`/contacts/${c.id}`)}
          onEdit={(c) => setEditing(c)}
          onDelete={(c) => del.ask(c.id, c.name)}
        />
      )}
      {editing && <ContactForm contact={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      {del.dialog}
    </>
  );
}
