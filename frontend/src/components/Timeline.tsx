// Timeline (spec 4.3, R-ACT-4): newest first, icon per type, follow-ups with a Done box.
import { ArrowRightLeft, Mail, Phone, StickyNote } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { TimelineEntry } from "../api/types";
import { dateTime, dueText, longDate, relativeTime } from "../lib/format";
import { RowMenu } from "./RowMenu";

export const TYPE_ICON = { note: StickyNote, call: Phone, email: Mail, stage_change: ArrowRightLeft } as const;
export const TYPE_LABEL = { note: "Note", call: "Call", email: "Email", stage_change: "Stage change" } as const;

export interface TimelineProps {
  entries: TimelineEntry[];
  today: string;
  /** On a contact's page, deal entries are labelled with the deal's name. */
  showDeal?: boolean;
  onEdit: (e: TimelineEntry) => void;
  onDelete: (e: TimelineEntry) => void;
  onToggleDone: (e: TimelineEntry, done: boolean) => void;
}

export function Timeline({ entries, today, showDeal = false, onEdit, onDelete, onToggleDone }: TimelineProps) {
  // The Done box answers at once; fresh entries from the server replace this.
  const [ticked, setTicked] = useState<Record<number, boolean>>({});
  useEffect(() => setTicked({}), [entries]);
  if (!entries.length) return <p className="muted" style={{ padding: "12px 0" }}>Nothing logged yet.</p>;
  const sorted = [...entries].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
  return (
    <ol className="timeline" aria-label="Timeline">
      {sorted.map((e) => {
        const Icon = TYPE_ICON[e.type];
        const done = ticked[e.id] ?? e.done;
        const overdue = e.follow_up_date !== null && !done && e.follow_up_date < today;
        return (
          <li key={`${e.kind}-${e.id}`} className="tl-item" data-kind={e.kind}>
            <span className={`tl-icon ${e.type}`} aria-label={TYPE_LABEL[e.type]} role="img">
              <Icon size={15} />
            </span>
            <div>
              <div>{e.description}</div>
              <div className="tl-meta">
                <span title={dateTime(e.at)}>{relativeTime(e.at)}</span>
                {showDeal && e.deal_id && (
                  <>
                    <span aria-hidden>·</span>
                    <Link className="link" to={`/deals/${e.deal_id}`}>
                      {e.deal_name}
                    </Link>
                  </>
                )}
              </div>
              {e.follow_up_date && (
                <div className={`tl-follow ${overdue ? "overdue" : ""} ${done ? "done" : ""}`}>
                  <span>Follow up</span>
                  <span className="date num">{longDate(e.follow_up_date)}</span>
                  {!done && <span className={overdue ? "late-text" : "muted"}>· {dueText(e.follow_up_date, today)}</span>}
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={done}
                      onChange={(ev) => {
                        setTicked((t) => ({ ...t, [e.id]: ev.target.checked }));
                        onToggleDone(e, ev.target.checked);
                      }}
                      aria-label={`Done: ${e.description}`}
                    />
                    Done
                  </label>
                </div>
              )}
            </div>
            {e.kind === "activity" ? (
              <RowMenu label={e.description} onEdit={() => onEdit(e)} onDelete={() => onDelete(e)} />
            ) : (
              <span />
            )}
          </li>
        );
      })}
    </ol>
  );
}
