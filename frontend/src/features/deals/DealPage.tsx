import { Check, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useDeal } from "../../api/hooks";
import type { Deal } from "../../api/types";
import { LateBadge, Money, StageChip } from "../../components/Chips";
import { PageHead } from "../../components/PageHead";
import { Fact, useRecordId } from "../../components/RecordBits";
import { ErrorState, Loading } from "../../components/States";
import { TimelinePanel } from "../../components/TimelinePanel";
import { useDeleteFlow } from "../../components/useDeleteFlow";
import { longDate, percent } from "../../lib/format";
import { OPEN_STAGES, STAGE_COLOR, STAGE_LABEL, STAGE_TEXT_ON_FILL } from "../../lib/stages";
import { DealForm } from "./DealForm";

/** Stage as steps: New → Negotiation, then Won or Lost (R-DEAL-5). */
export function StageSteps({ deal }: { deal: Deal }) {
  const steps = [...OPEN_STAGES, deal.stage === "lost" ? "lost" : "won"] as const;
  const current = deal.stage === "lost" ? steps.length - 1 : steps.indexOf(deal.stage as (typeof steps)[number]);
  return (
    <ol className="steps" aria-label="Stage">
      {steps.map((s, i) => {
        const reached = i <= current && deal.stage !== "lost" ? true : s === "lost";
        const isCurrent = s === deal.stage;
        return (
          <li
            key={s}
            className="step"
            aria-current={isCurrent ? "step" : undefined}
            style={reached ? { background: STAGE_COLOR[s], color: STAGE_TEXT_ON_FILL[s] } : undefined}
          >
            {i < current && deal.stage !== "lost" && <Check size={12} style={{ marginRight: 4, verticalAlign: -1 }} />}
            {STAGE_LABEL[s]}
          </li>
        );
      })}
    </ol>
  );
}

export function DealPage() {
  const id = useRecordId(useParams().id);
  const deal = useDeal(id);
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const del = useDeleteFlow("deals", () => navigate("/deals"));

  if (deal.isPending) return <Loading />;
  if (deal.isError) return <ErrorState error={deal.error} />;
  const d = deal.data;

  return (
    <>
      <PageHead
        title={d.name}
        back={{ to: "/deals", label: "Deals" }}
        actions={
          <>
            <button className="btn btn-secondary" onClick={() => setEditing(true)}>
              <Pencil size={15} /> Edit
            </button>
            <button className="btn btn-secondary" onClick={() => del.ask(d.id, d.name)}>
              <Trash2 size={15} /> Delete
            </button>
          </>
        }
      />
      <div className="stack">
        <section className="panel record-head" aria-label="Details">
          <StageSteps deal={d} />
          <div className="facts">
            <Fact label="Stage">
              <StageChip stage={d.stage} />
            </Fact>
            <Fact label="Value (USD)">
              <Money cents={d.value} />
            </Fact>
            <Fact label="Probability">
              <span className="num">{percent(d.probability)}</span>
            </Fact>
            <Fact label="Expected (USD)">
              <Money cents={d.expected_revenue} />
            </Fact>
            <Fact label="Close date">
              {d.close_date && (
                <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
                  <span className={`num ${d.is_late ? "late-text" : ""}`}>{longDate(d.close_date)}</span>
                  {d.is_late && <LateBadge />}
                </span>
              )}
            </Fact>
            <Fact label="Organization">
              {d.organization_id && (
                <Link className="link" to={`/organizations/${d.organization_id}`}>
                  {d.organization_name}
                </Link>
              )}
            </Fact>
            <Fact label="Main contact">
              {d.main_contact_id && (
                <Link className="link" to={`/contacts/${d.main_contact_id}`}>
                  {d.main_contact_name}
                </Link>
              )}
            </Fact>
          </div>
        </section>
        <TimelinePanel kind="deal" id={id} />
      </div>
      {editing && <DealForm deal={d} onClose={() => setEditing(false)} />}
      {del.dialog}
    </>
  );
}
