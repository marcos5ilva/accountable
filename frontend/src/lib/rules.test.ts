import { columnTotals, expectedRevenue, isLate, openTotals, positionFor, todayISO, USUAL_PROBABILITY } from "./rules";

// Same cases as backend/tests/test_rules.py
test("usual probabilities", () => {
  expect(USUAL_PROBABILITY).toEqual({ new: 10, qualified: 25, proposal: 50, negotiation: 75, won: 100, lost: 0 });
});

test("late", () => {
  const today = "2026-12-06";
  expect(isLate("proposal", "2026-12-05", today)).toBe(true);
  expect(isLate("proposal", today, today)).toBe(false);
  expect(isLate("proposal", "2026-12-07", today)).toBe(false);
  expect(isLate("won", "2026-01-01", today)).toBe(false);
  expect(isLate("lost", "2026-01-01", today)).toBe(false);
  expect(isLate("negotiation", null, today)).toBe(false);
});

test("expected revenue in cents, half up", () => {
  expect(expectedRevenue(4_820_000, 50)).toBe(2_410_000);
  expect(expectedRevenue(1, 50)).toBe(1);
  expect(expectedRevenue(3, 10)).toBe(0);
  expect(expectedRevenue(7, 10)).toBe(1);
});

test("open and column totals", () => {
  const deals = [
    { stage: "new" as const, value: 100_00, probability: 10 },
    { stage: "negotiation" as const, value: 200_00, probability: 80 },
    { stage: "won" as const, value: 999_00, probability: 100 },
    { stage: "lost" as const, value: 555_00, probability: 0 },
  ];
  expect(openTotals(deals)).toEqual({ value: 300_00, expected: 170_00, count: 2 });
  expect(columnTotals(deals, "negotiation")).toEqual({ value: 200_00, expected: 160_00, count: 1 });
  expect(columnTotals(deals, "won")).toEqual({ value: 999_00, expected: 999_00, count: 1 });
});

test("position for a dropped card", () => {
  const col = [
    { id: 1, position: 1024 },
    { id: 2, position: 2048 },
  ];
  expect(positionFor([], null, null)).toBe(1024);
  expect(positionFor(col, null, null)).toBe(3072);
  expect(positionFor(col, 1, null)).toBe(0);
  expect(positionFor(col, 2, null)).toBe(1536);
  expect(positionFor(col, null, 1)).toBe(1536);
  expect(positionFor(col, null, 2)).toBe(3072);
});

test("today is the local date", () => {
  expect(todayISO(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
});
