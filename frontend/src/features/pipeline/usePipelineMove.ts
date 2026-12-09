// Optimistic board move (R-PIPE-4): the card and every total move at once;
// a failed save puts the card back and says so.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client";
import { keys, refreshAll } from "../../api/hooks";
import type { Deal } from "../../api/types";
import { expectedRevenue, isClosed, isLate, positionFor, todayISO, USUAL_PROBABILITY } from "../../lib/rules";
import type { Stage } from "../../lib/stages";
import { useToast } from "../../app/toast";

export interface MoveVars {
  id: number;
  stage: Stage;
  beforeId: number | null;
  afterId: number | null;
}

/** The deals list after a move, worked out on the client to show it straight away. */
export function applyMove(deals: Deal[], { id, stage, beforeId, afterId }: MoveVars, today = todayISO()): Deal[] {
  const moving = deals.find((d) => d.id === id);
  if (!moving) return deals;
  const column = deals
    .filter((d) => d.stage === stage && d.id !== id)
    .sort((a, b) => a.position - b.position || a.id - b.id);
  const position = positionFor(column, beforeId, afterId);
  const changed = moving.stage !== stage;
  const probability = changed ? USUAL_PROBABILITY[stage] : moving.probability;
  const close_date = changed && isClosed(stage) ? today : moving.close_date;
  const moved: Deal = {
    ...moving,
    stage,
    position,
    probability,
    close_date,
    expected_revenue: expectedRevenue(moving.value, probability),
    is_late: isLate(stage, close_date, today),
  };
  return deals.map((d) => (d.id === id ? moved : d));
}

export function usePipelineMove() {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (v: MoveVars) =>
      api<Deal>(`/deals/${v.id}/move`, {
        method: "POST",
        body: { stage: v.stage, before_id: v.beforeId ?? undefined, after_id: v.beforeId === null ? (v.afterId ?? undefined) : undefined },
      }),
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: keys.deals });
      const previous = qc.getQueryData<Deal[]>(keys.deals);
      if (previous) qc.setQueryData<Deal[]>(keys.deals, applyMove(previous, v));
      return { previous };
    },
    onError: (_err, _v, ctx) => {
      if (ctx?.previous) qc.setQueryData(keys.deals, ctx.previous);
      toast("The move couldn't be saved, so the card went back.", "error");
    },
    onSettled: () => refreshAll(qc),
  });
}
