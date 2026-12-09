// Pipeline board, mockup B "Ledger" (spec 4.4, R-PIPE-1..7).
import {
  closestCorners,
  DndContext,
  pointerWithin,
  type CollisionDetection,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Plus, Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useDeals } from "../../api/hooks";
import type { Deal } from "../../api/types";
import { Money } from "../../components/Chips";
import { ErrorState, Loading } from "../../components/States";
import { compactMoney, plural } from "../../lib/format";
import { columnTotals, isClosed, openTotals } from "../../lib/rules";
import { OPEN_STAGES, STAGES, STAGE_COLOR, STAGE_LABEL, STAGE_TEXT_ON_FILL, type Stage } from "../../lib/stages";
import { DealForm } from "../deals/DealForm";
import { ClosedCardBody, DealCardBody, SortableCard } from "./cards";
import { usePipelineMove } from "./usePipelineMove";

type Columns = Record<Stage, number[]>;

/** Cards drawn per column at first; the rest behind "Show more" so big boards stay quick. Totals count every deal. */
const PAGE = 50;

function ShowMore({ total, shown, onMore }: { total: number; shown: number; onMore: () => void }) {
  if (shown >= total) return null;
  return (
    <button type="button" className="btn btn-secondary btn-sm show-more" onClick={onMore}>
      Show {Math.min(PAGE, total - shown)} more of {total - shown}
    </button>
  );
}

function toColumns(deals: Deal[]): Columns {
  const cols = Object.fromEntries(STAGES.map((s) => [s, [] as Deal[]])) as Record<Stage, Deal[]>;
  for (const d of deals) cols[d.stage].push(d);
  const byPosition = (a: Deal, b: Deal) => a.position - b.position || a.id - b.id;
  // Won and Lost list the most recently closed first, as in the design.
  const byClosed = (a: Deal, b: Deal) => (b.close_date ?? "").localeCompare(a.close_date ?? "") || b.id - a.id;
  return Object.fromEntries(
    STAGES.map((s) => [s, cols[s].sort(isClosed(s) ? byClosed : byPosition).map((d) => d.id)]),
  ) as Columns;
}

/** What's under the pointer wins (cards before columns); otherwise the nearest card or column. */
const collision: CollisionDetection = (args) => {
  const under = pointerWithin(args);
  if (under.length) {
    const cards = under.filter((c) => !(STAGES as readonly UniqueIdentifier[]).includes(c.id));
    return cards.length ? cards : under;
  }
  return closestCorners(args);
};

export function matches(d: Deal, q: string) {
  const s = q.trim().toLowerCase();
  return !s || d.name.toLowerCase().includes(s) || (d.organization_name ?? "").toLowerCase().includes(s);
}

export function PipelinePage() {
  const deals = useDeals();
  const move = usePipelineMove();
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState<Stage | null>(null);
  const filtered = useMemo(() => (deals.data ?? []).filter((d) => matches(d, query)), [deals.data, query]);
  const byId = useMemo(() => new Map((deals.data ?? []).map((d) => [d.id, d])), [deals.data]);

  // Card order while dragging lives here; it follows the server data otherwise.
  const [columns, setColumns] = useState<Columns>(() => toColumns(filtered));
  const dragging = useRef(false);
  const startStage = useRef<Stage | null>(null);
  const [activeId, setActiveId] = useState<number | null>(null);
  useEffect(() => {
    if (!dragging.current) setColumns(toColumns(filtered));
  }, [filtered]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const findStage = (id: UniqueIdentifier): Stage | null => {
    if ((STAGES as readonly UniqueIdentifier[]).includes(id)) return id as Stage;
    return STAGES.find((s) => columns[s].includes(id as number)) ?? null;
  };

  // Cards shown with the stage they are over right now, so totals follow the drag too.
  const shown = useMemo(() => {
    const where = new Map<number, Stage>();
    for (const s of STAGES) for (const id of columns[s]) where.set(id, s);
    return filtered.map((d) => (where.get(d.id) && where.get(d.id) !== d.stage ? { ...d, stage: where.get(d.id)! } : d));
  }, [filtered, columns]);

  const onDragStart = ({ active }: DragStartEvent) => {
    dragging.current = true;
    startStage.current = findStage(active.id);
    setActiveId(active.id as number);
  };

  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over) return;
    const from = findStage(active.id);
    const to = findStage(over.id);
    if (!from || !to || from === to) return;
    setColumns((cols) => {
      const target = cols[to];
      const overIndex = target.indexOf(over.id as number);
      const index = isClosed(to) ? 0 : overIndex >= 0 ? overIndex : target.length;
      return {
        ...cols,
        [from]: cols[from].filter((id) => id !== active.id),
        [to]: [...target.slice(0, index), active.id as number, ...target.slice(index)],
      };
    });
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const id = active.id as number;
    setActiveId(null);
    const stage = findStage(id);
    if (!over || !stage) {
      dragging.current = false;
      setColumns(toColumns(filtered));
      return;
    }
    let list = columns[stage];
    const overStage = findStage(over.id);
    if (!isClosed(stage) && overStage === stage && over.id !== id) {
      if (list.includes(over.id as number)) {
        list = arrayMove(list, list.indexOf(id), list.indexOf(over.id as number));
      } else if (over.id === stage) {
        list = [...list.filter((x) => x !== id), id]; // dropped in the empty space under the cards
      }
      setColumns((cols) => ({ ...cols, [stage]: list }));
    }
    const i = list.indexOf(id);
    const beforeId = list[i + 1] ?? null;
    const afterId = i > 0 ? list[i - 1] : null;
    const original = toColumns(filtered)[startStage.current ?? stage];
    const oi = original.indexOf(id);
    const unchanged = stage === startStage.current && (original[oi + 1] ?? null) === beforeId && (oi > 0 ? original[oi - 1] : null) === afterId;
    dragging.current = false;
    if (isClosed(stage)) {
      // Order inside Won and Lost follows the close date, so only the stage matters.
      if (stage !== startStage.current) move.mutate({ id, stage, beforeId: null, afterId: null });
      else setColumns(toColumns(filtered));
      return;
    }
    if (!unchanged) move.mutate({ id, stage, beforeId, afterId });
  };

  const onDragCancel = () => {
    dragging.current = false;
    setActiveId(null);
    setColumns(toColumns(filtered));
  };

  if (deals.isPending) return <Loading />;
  if (deals.isError) return <ErrorState error={deals.error} />;

  const open = openTotals(shown);
  const late = shown.filter((d) => d.is_late && OPEN_STAGES.includes(d.stage as (typeof OPEN_STAGES)[number])).length;
  const isFiltered = query.trim() !== "";
  const active = activeId !== null ? byId.get(activeId) : undefined;
  const activeStage = activeId !== null ? findStage(activeId) : null;

  return (
    <>
      <section className="panel pipe-summary" aria-label="Pipeline summary">
        <div className="pipe-top">
          <h1 className="serif pipe-title">Pipeline</h1>
          <div className="pipe-kpi">
            <span className="k">Open pipeline (USD)</span>
            <Money cents={open.value} className="v" />
          </div>
          <div className="pipe-kpi">
            <span className="k">Expected revenue (USD)</span>
            <Money cents={open.expected} className="v" />
          </div>
          <div className="pipe-kpi">
            <span className="k">Open deals</span>
            <span className="v num">
              {open.count}
              {late > 0 && <span className="pipe-late late-text"> · {late} late</span>}
            </span>
          </div>
          <span style={{ flex: 1 }} />
          <label className="search">
            <Search size={16} aria-hidden />
            <span className="sr-only">Search deals</span>
            <input className="input" type="search" placeholder="Search deals" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <button className="btn btn-primary" onClick={() => setAdding("new")}>
            <Plus size={16} /> Add deal
          </button>
        </div>
        {isFiltered && (
          <p className="muted pipe-filtered" role="status">
            Totals are for the {plural(filtered.length, "filtered card")}.
          </p>
        )}
        <div className="ribbon" aria-label="Open value by stage">
          {OPEN_STAGES.map((s) => {
            const t = columnTotals(shown, s);
            return (
              <div
                key={s}
                className="ribbon-seg"
                style={{ flexGrow: open.value ? Math.max(t.value, open.value * 0.06) : 1, background: STAGE_COLOR[s], color: STAGE_TEXT_ON_FILL[s] }}
              >
                <span>{STAGE_LABEL[s]}</span>
                <span className="num" title={`${STAGE_LABEL[s]}: ${compactMoney(t.value)}`}>
                  {compactMoney(t.value)}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <DndContext
        sensors={sensors}
        collisionDetection={collision}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={onDragCancel}
      >
        <div className="board">
          {OPEN_STAGES.map((s) => (
            <OpenColumn key={s} stage={s} ids={columns[s]} byId={byId} deals={shown} onAdd={() => setAdding(s)} />
          ))}
          <div className="closed-col">
            {(["won", "lost"] as const).map((s) => (
              <ClosedPanel key={s} stage={s} ids={columns[s]} byId={byId} deals={shown} />
            ))}
          </div>
        </div>
        <DragOverlay dropAnimation={null}>
          {active ? (
            activeStage === "won" || activeStage === "lost" ? (
              <div className="closed-card lifted">
                <ClosedCardBody deal={active} />
              </div>
            ) : (
              <div className="deal-card lifted">
                <DealCardBody deal={active} />
              </div>
            )
          ) : null}
        </DragOverlay>
      </DndContext>
      {adding && <DealForm preset={{ stage: adding }} onClose={() => setAdding(null)} />}
    </>
  );
}

function OpenColumn({ stage, ids, byId, deals, onAdd }: { stage: Stage; ids: number[]; byId: Map<number, Deal>; deals: Deal[]; onAdd: () => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  const [limit, setLimit] = useState(PAGE);
  const visible = ids.length > limit ? ids.slice(0, limit) : ids;
  const t = columnTotals(deals, stage);
  return (
    <section className="column" aria-label={`${STAGE_LABEL[stage]} column`} data-stage={stage}>
      <header className="col-head" style={{ background: STAGE_COLOR[stage], color: STAGE_TEXT_ON_FILL[stage] }}>
        <span className="col-name">{STAGE_LABEL[stage]}</span>
        <span className="num col-count" data-testid={`count-${stage}`}>
          {t.count}
        </span>
        <span style={{ flex: 1 }} />
        <button className="col-add" onClick={onAdd} aria-label={`Add deal at ${STAGE_LABEL[stage]}`}>
          <Plus size={15} />
        </button>
      </header>
      <div className="col-totals">
        <span>
          Value <Money cents={t.value} className="strong" />
        </span>
        <span>
          Expected <Money cents={t.expected} className="strong" />
        </span>
      </div>
      <SortableContext id={stage} items={visible} strategy={verticalListSortingStrategy}>
        <div ref={setNodeRef} className={`col-cards ${isOver ? "over" : ""}`}>
          {visible.map((id) => {
            const d = byId.get(id);
            return d ? <SortableCard key={id} deal={d} /> : null;
          })}
          {ids.length === 0 && <div className="col-empty">Drop a deal here</div>}
          <ShowMore total={ids.length} shown={visible.length} onMore={() => setLimit((n) => n + PAGE)} />
        </div>
      </SortableContext>
    </section>
  );
}

function ClosedPanel({ stage, ids, byId, deals }: { stage: "won" | "lost"; ids: number[]; byId: Map<number, Deal>; deals: Deal[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  const [limit, setLimit] = useState(PAGE);
  const visible = ids.length > limit ? ids.slice(0, limit) : ids;
  const t = columnTotals(deals, stage);
  return (
    <section ref={setNodeRef} className={`panel closed-panel ${isOver ? "over" : ""}`} aria-label={`${STAGE_LABEL[stage]} column`} data-stage={stage}>
      <div className="closed-head">
        <span className="dot" style={{ background: STAGE_COLOR[stage] }} aria-hidden />
        <strong>{STAGE_LABEL[stage]}</strong>
        <span className="num muted" data-testid={`count-${stage}`}>
          {t.count}
        </span>
      </div>
      <p className="closed-sub muted">
        <Money cents={t.value} /> · not in open totals
      </p>
      <SortableContext id={stage} items={visible} strategy={verticalListSortingStrategy}>
        <div className="closed-list">
          {visible.map((id) => {
            const d = byId.get(id);
            return d ? <SortableCard key={id} deal={d} closed /> : null;
          })}
          <ShowMore total={ids.length} shown={visible.length} onMore={() => setLimit((n) => n + PAGE)} />
        </div>
      </SortableContext>
      <div className={`drop-zone ${stage}`}>{stage === "won" ? "Drop here to mark won" : "Drop here to mark lost"}</div>
    </section>
  );
}
