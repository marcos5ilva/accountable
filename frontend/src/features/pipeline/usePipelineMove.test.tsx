import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { keys } from "../../api/hooks";
import type { Deal } from "../../api/types";
import { ToastProvider } from "../../app/toast";
import { columnTotals, openTotals } from "../../lib/rules";
import { deal } from "../../test/fixtures";
import { apiError, makeTestClient, mockApi } from "../../test/render";
import { applyMove, usePipelineMove } from "./usePipelineMove";

const start = (): Deal[] => [
  deal({ id: 1, stage: "proposal", value: 100_00, probability: 60, position: 1024 }),
  deal({ id: 2, stage: "negotiation", value: 200_00, probability: 75, position: 1024 }),
  deal({ id: 3, stage: "negotiation", value: 300_00, probability: 75, position: 2048 }),
];

function setup() {
  const client = makeTestClient();
  client.setQueryData(keys.deals, start());
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  );
  const { result } = renderHook(() => usePipelineMove(), { wrapper });
  return { client, result };
}

test("applyMove: stage, usual probability, position between neighbours, close date for Won", () => {
  const moved = applyMove(start(), { id: 1, stage: "negotiation", beforeId: 3, afterId: 2 }, "2026-12-06");
  const d = moved.find((x) => x.id === 1)!;
  expect([d.stage, d.probability, d.position, d.expected_revenue]).toEqual(["negotiation", 75, 1536, 75_00]);
  const won = applyMove(start(), { id: 2, stage: "won", beforeId: null, afterId: null }, "2026-12-06").find((x) => x.id === 2)!;
  expect([won.stage, won.probability, won.close_date, won.is_late]).toEqual(["won", 100, "2026-12-06", false]);
});

test("optimistic: the card and all totals move at once (R-PIPE-4)", async () => {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  mockApi({
    "POST /deals/1/move": async () => {
      await gate;
      return deal({ id: 1, stage: "negotiation" });
    },
    "GET /deals": start(),
  });
  const { client, result } = setup();
  act(() => result.current.mutate({ id: 1, stage: "negotiation", beforeId: 2, afterId: null }));
  await waitFor(() => expect(client.getQueryData<Deal[]>(keys.deals)!.find((d) => d.id === 1)!.stage).toBe("negotiation"));
  const now = client.getQueryData<Deal[]>(keys.deals)!;
  expect(columnTotals(now, "proposal")).toEqual({ value: 0, expected: 0, count: 0 });
  expect(columnTotals(now, "negotiation")).toEqual({ value: 600_00, expected: 450_00, count: 3 });
  expect(openTotals(now).expected).toBe(450_00); // 60% hand-set became the usual 75%
  release();
});

test("a failed save puts the card back and says so (R-PIPE-4)", async () => {
  mockApi({ "POST /deals/1/move": () => apiError(500, "boom"), "GET /deals": start() });
  const { client, result } = setup();
  act(() => result.current.mutate({ id: 1, stage: "won", beforeId: null, afterId: null }));
  expect(await screen.findByText("The move couldn't be saved, so the card went back.")).toBeInTheDocument();
  expect(client.getQueryData<Deal[]>(keys.deals)!.find((d) => d.id === 1)!.stage).toBe("proposal");
});

test("sends one neighbour so the server can place it even when cards are filtered", async () => {
  const { calls } = mockApi({ "POST /deals/1/move": deal({ id: 1 }), "GET /deals": start() });
  const { result } = setup();
  await act(() => result.current.mutateAsync({ id: 1, stage: "negotiation", beforeId: 3, afterId: 2 }));
  expect(calls[0].body).toEqual({ stage: "negotiation", before_id: 3 });
});
