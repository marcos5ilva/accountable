// Mirror of backend/app/rules.py, only to show results straight away (R-RULE-6).
import { CLOSED_STAGES, OPEN_STAGES, type Stage } from "./stages";

export const USUAL_PROBABILITY: Record<Stage, number> = {
  new: 10,
  qualified: 25,
  proposal: 50,
  negotiation: 75,
  won: 100,
  lost: 0,
};

export const POSITION_STEP = 1024;

/** Today's local date as YYYY-MM-DD (C10). */
export function todayISO(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isClosed(stage: Stage): boolean {
  return CLOSED_STAGES.includes(stage);
}

export function isLate(stage: Stage, closeDate: string | null, today: string): boolean {
  return !isClosed(stage) && closeDate !== null && closeDate < today;
}

/** Value x probability in whole cents, rounded half up (same as the backend). */
export function expectedRevenue(valueCents: number, probability: number): number {
  return Math.floor((valueCents * probability + 50) / 100);
}

export interface MoneyDeal {
  stage: Stage;
  value: number;
  probability: number;
}

export interface Totals {
  value: number;
  expected: number;
  count: number;
}

/** Open totals: Won and Lost are left out (R-RULE-5). */
export function openTotals(deals: Iterable<MoneyDeal>): Totals {
  const t = { value: 0, expected: 0, count: 0 };
  for (const d of deals) {
    if (isClosed(d.stage)) continue;
    t.value += d.value;
    t.expected += expectedRevenue(d.value, d.probability);
    t.count += 1;
  }
  return t;
}

/** Totals of one column, Won and Lost included (count and value). */
export function columnTotals(deals: Iterable<MoneyDeal>, stage: Stage): Totals {
  const t = { value: 0, expected: 0, count: 0 };
  for (const d of deals) {
    if (d.stage !== stage) continue;
    t.value += d.value;
    t.expected += expectedRevenue(d.value, d.probability);
    t.count += 1;
  }
  return t;
}

export function openStageIndex(stage: Stage): number {
  return (OPEN_STAGES as readonly string[]).indexOf(stage);
}

/**
 * Position for a card dropped into a column (sorted, without the card).
 * beforeId: the card it goes directly above; afterId: directly below. Neither: bottom.
 * Mirrors plan_position on the server, without renumbering.
 */
export function positionFor(
  column: { id: number; position: number }[],
  beforeId: number | null,
  afterId: number | null,
): number {
  let index = column.length;
  if (beforeId !== null) {
    const i = column.findIndex((c) => c.id === beforeId);
    if (i >= 0) index = i;
  } else if (afterId !== null) {
    const i = column.findIndex((c) => c.id === afterId);
    if (i >= 0) index = i + 1;
  }
  const above = index > 0 ? column[index - 1].position : null;
  const below = index < column.length ? column[index].position : null;
  if (above === null && below === null) return POSITION_STEP;
  if (above === null) return below! - POSITION_STEP;
  if (below === null) return above + POSITION_STEP;
  return (above + below) / 2;
}
