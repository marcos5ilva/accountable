import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useContacts, useDeals, useOrganization } from "../../api/hooks";
import { LateBadge, Money, StageChip, StatusChip } from "../../components/Chips";
import { PageHead } from "../../components/PageHead";
import { Fact, useRecordId } from "../../components/RecordBits";
import { ErrorState, Loading } from "../../components/States";
import { useDeleteFlow } from "../../components/useDeleteFlow";
import { ContactForm } from "../contacts/ContactForm";
import { DealForm } from "../deals/DealForm";
import { OrganizationForm } from "./OrganizationForm";

export function OrganizationPage() {
  const id = useRecordId(useParams().id);
  const org = useOrganization(id);
  const contacts = useContacts();
  const deals = useDeals();
  const navigate = useNavigate();
  const [panel, setPanel] = useState<"edit" | "contact" | "deal" | null>(null);
  const del = useDeleteFlow("organizations", () => navigate("/organizations"));

  if (org.isPending) return <Loading />;
  if (org.isError) return <ErrorState error={org.error} />;
  const o = org.data;
  const theirContacts = (contacts.data ?? []).filter((c) => c.organization_id === id);
  const theirDeals = (deals.data ?? []).filter((d) => d.organization_id === id);

  return (
    <>
      <PageHead
        title={o.name}
        back={{ to: "/organizations", label: "Organizations" }}
        actions={
          <>
            <button className="btn btn-secondary" onClick={() => setPanel("edit")}>
              <Pencil size={15} /> Edit
            </button>
            <button className="btn btn-secondary" onClick={() => del.ask(o.id, o.name)}>
              <Trash2 size={15} /> Delete
            </button>
          </>
        }
      />
      <div className="stack">
        <section className="panel record-head" aria-label="Details">
          <div className="facts">
            <Fact label="Industry">{o.industry}</Fact>
            <Fact label="Website">
              {o.website && (
                <a className="link" href={o.website.startsWith("http") ? o.website : `https://${o.website}`} target="_blank" rel="noreferrer">
                  {o.website}
                </a>
              )}
            </Fact>
            <Fact label="Contacts">
              <span className="num">{o.contact_count}</span>
            </Fact>
            <Fact label="Open deals">
              <span className="num">{o.open_deal_count}</span>
            </Fact>
            <Fact label="Open value (USD)">
              <Money cents={o.open_value} />
            </Fact>
          </div>
          {o.notes && <p className="muted">{o.notes}</p>}
        </section>
        <div className="two-col">
          <section className="panel panel-pad" aria-label="Deals">
            <div className="panel-head">
              <h2>Deals</h2>
              <button className="btn btn-secondary btn-sm" onClick={() => setPanel("deal")}>
                <Plus size={14} /> Add deal
              </button>
            </div>
            {theirDeals.length === 0 ? (
              <p className="muted">No deals yet.</p>
            ) : (
              <ul className="mini-list">
                {theirDeals.map((d) => (
                  <li key={d.id}>
                    <div>
                      <Link className="link" to={`/deals/${d.id}`}>
                        {d.name}
                      </Link>
                      <div className="sub">{d.main_contact_name ?? "No main contact"}</div>
                    </div>
                    <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                      {d.is_late && <LateBadge />}
                      <StageChip stage={d.stage} />
                      <Money cents={d.value} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="panel panel-pad" aria-label="Contacts">
            <div className="panel-head">
              <h2>Contacts</h2>
              <button className="btn btn-secondary btn-sm" onClick={() => setPanel("contact")}>
                <Plus size={14} /> Add contact
              </button>
            </div>
            {theirContacts.length === 0 ? (
              <p className="muted">No contacts yet.</p>
            ) : (
              <ul className="mini-list">
                {theirContacts.map((c) => (
                  <li key={c.id}>
                    <div>
                      <Link className="link" to={`/contacts/${c.id}`}>
                        {c.name}
                      </Link>
                      <div className="sub">{c.job_title ?? ""}</div>
                    </div>
                    <StatusChip status={c.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
      {panel === "edit" && <OrganizationForm organization={o} onClose={() => setPanel(null)} />}
      {panel === "contact" && <ContactForm presetOrganizationId={o.id} onClose={() => setPanel(null)} />}
      {panel === "deal" && <DealForm preset={{ organization_id: o.id }} onClose={() => setPanel(null)} />}
      {del.dialog}
    </>
  );
}
