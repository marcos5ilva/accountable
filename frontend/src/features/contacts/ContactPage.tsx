import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useContact, useDeals } from "../../api/hooks";
import { LateBadge, Money, StageChip, StatusChip } from "../../components/Chips";
import { PageHead } from "../../components/PageHead";
import { Fact, useRecordId } from "../../components/RecordBits";
import { ErrorState, Loading } from "../../components/States";
import { TimelinePanel } from "../../components/TimelinePanel";
import { useDeleteFlow } from "../../components/useDeleteFlow";
import { ContactForm } from "./ContactForm";

export function ContactPage() {
  const id = useRecordId(useParams().id);
  const contact = useContact(id);
  const deals = useDeals();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const del = useDeleteFlow("contacts", () => navigate("/contacts"));

  if (contact.isPending) return <Loading />;
  if (contact.isError) return <ErrorState error={contact.error} />;
  const c = contact.data;
  const theirDeals = (deals.data ?? []).filter((d) => d.main_contact_id === id);

  return (
    <>
      <PageHead
        title={c.name}
        back={{ to: "/contacts", label: "Contacts" }}
        actions={
          <>
            <button className="btn btn-secondary" onClick={() => setEditing(true)}>
              <Pencil size={15} /> Edit
            </button>
            <button className="btn btn-secondary" onClick={() => del.ask(c.id, c.name)}>
              <Trash2 size={15} /> Delete
            </button>
          </>
        }
      />
      <div className="stack">
        <section className="panel record-head" aria-label="Details">
          <div className="facts">
            <Fact label="Status">
              <StatusChip status={c.status} />
            </Fact>
            <Fact label="Organization">
              {c.organization_id && (
                <Link className="link" to={`/organizations/${c.organization_id}`}>
                  {c.organization_name}
                </Link>
              )}
            </Fact>
            <Fact label="Job title">{c.job_title}</Fact>
            <Fact label="Email">{c.email && <a className="link" href={`mailto:${c.email}`}>{c.email}</a>}</Fact>
            <Fact label="Phone">{c.phone && <span className="num">{c.phone}</span>}</Fact>
          </div>
        </section>
        <div className="two-col">
          <TimelinePanel kind="contact" id={id} />
          <section className="panel panel-pad" aria-label="Deals">
            <div className="panel-head">
              <h2>Deals as main contact</h2>
            </div>
            {theirDeals.length === 0 ? (
              <p className="muted">Not the main contact on any deal.</p>
            ) : (
              <ul className="mini-list">
                {theirDeals.map((d) => (
                  <li key={d.id}>
                    <div>
                      <Link className="link" to={`/deals/${d.id}`}>
                        {d.name}
                      </Link>
                      <div className="sub">
                        <Money cents={d.value} />
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      {d.is_late && <LateBadge />}
                      <StageChip stage={d.stage} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
      {editing && <ContactForm contact={c} onClose={() => setEditing(false)} />}
      {del.dialog}
    </>
  );
}
