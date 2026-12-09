import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CalendarDays, GripVertical } from "lucide-react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import type { Deal } from "../../api/types";
import { LateBadge, Money } from "../../components/Chips";
import { longDate, percent, shortDate } from "../../lib/format";

export function DealCardBody({ deal }: { deal: Deal }) {
  return (
    <>
      <div className="card-top">
        <div>
          <div className="card-name">{deal.name}</div>
          <div className="card-org">{deal.organization_name ?? "No organization"}</div>
        </div>
        {deal.is_late ? <span className="late-dot" aria-hidden /> : <GripVertical size={14} className="grip" aria-hidden />}
      </div>
      <div className="card-money">
        <Money cents={deal.value} className="card-value" />
        <span className="num muted">{percent(deal.probability)}</span>
      </div>
      <div className="card-foot">
        <span className={`card-date ${deal.is_late ? "late-text" : "muted"}`} title={deal.close_date ? longDate(deal.close_date) : undefined}>
          <CalendarDays size={13} aria-hidden /> Close{" "}
          <span className="num">{deal.close_date ? shortDate(deal.close_date) : "not set"}</span>
        </span>
        {deal.is_late && <LateBadge />}
      </div>
    </>
  );
}

export function ClosedCardBody({ deal }: { deal: Deal }) {
  return (
    <>
      <div>
        <div className="closed-name">{deal.name}</div>
        <div className="card-org">{deal.organization_name ?? "No organization"}</div>
      </div>
      <div style={{ textAlign: "right" }}>
        <Money cents={deal.value} />
        <div className="num muted" style={{ fontSize: 12 }}>
          {deal.close_date ? shortDate(deal.close_date) : ""}
        </div>
      </div>
    </>
  );
}

/** A draggable card; a click without moving opens the deal. */
export function SortableCard({ deal, closed = false }: { deal: Deal; closed?: boolean }) {
  const navigate = useNavigate();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: deal.id });
  const style = { transform: CSS.Translate.toString(transform), transition };
  const body: ReactNode = closed ? <ClosedCardBody deal={deal} /> : <DealCardBody deal={deal} />;
  return (
    <article
      ref={setNodeRef}
      style={style}
      className={`${closed ? "closed-card" : "deal-card"} ${isDragging ? "placeholder" : ""} ${deal.is_late ? "is-late" : ""}`}
      aria-label={deal.name}
      data-deal-id={deal.id}
      {...attributes}
      {...listeners}
      aria-roledescription="draggable deal"
      onClick={() => navigate(`/deals/${deal.id}`)}
      onKeyDown={(e) => {
        listeners?.onKeyDown?.(e);
        if (e.key === "Enter" && !e.defaultPrevented) navigate(`/deals/${deal.id}`);
      }}
    >
      {body}
    </article>
  );
}
