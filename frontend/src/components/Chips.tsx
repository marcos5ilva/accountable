import { compactMoney, money } from "../lib/format";
import { STAGE_COLOR, STAGE_LABEL, STATUS_LABEL, STATUS_TINT, type Stage, type Status } from "../lib/stages";

export function StageChip({ stage }: { stage: Stage }) {
  return (
    <span className="chip" style={{ background: `${STAGE_COLOR[stage]}1f` }}>
      <span className="dot" style={{ background: STAGE_COLOR[stage] }} aria-hidden />
      {STAGE_LABEL[stage]}
    </span>
  );
}

export function StatusChip({ status }: { status: Status }) {
  return (
    <span className="chip" style={{ background: STATUS_TINT[status] }}>
      {STATUS_LABEL[status]}
    </span>
  );
}

export function LateBadge() {
  return <span className="late-badge">Late</span>;
}

/** Money in mono. compact: $1.2M with the full amount on hover. */
export function Money({ cents, compact = false, className = "" }: { cents: number; compact?: boolean; className?: string }) {
  return compact ? (
    <span className={`num ${className}`} title={money(cents)}>
      {compactMoney(cents)}
    </span>
  ) : (
    <span className={`num ${className}`}>{money(cents)}</span>
  );
}

export function KpiTile({ label, value, sub, tone }: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: "sea" }) {
  return (
    <div className="kpi">
      <div className="kpi-label">{label}</div>
      <div className={`kpi-value num ${tone ?? ""}`}>{value}</div>
      {sub && <div className="kpi-sub">{sub}</div>}
    </div>
  );
}
