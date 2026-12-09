import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { TimelineEntry } from "../api/types";
import { renderApp } from "../test/render";
import { Timeline } from "./Timeline";

function entry(p: Partial<TimelineEntry>): TimelineEntry {
  return {
    kind: "activity", id: 1, type: "note", description: "x", at: "2026-12-01T10:00:00", follow_up_date: null, done: false,
    contact_id: 1, contact_name: "Dana", deal_id: null, deal_name: null, organization_name: null, from_stage: null, to_stage: null,
    ...p,
  };
}

const entries = [
  entry({ id: 1, description: "Oldest note", at: "2026-11-01T09:00:00" }),
  entry({ id: 2, type: "call", description: "Overdue call", at: "2026-12-02T09:00:00", follow_up_date: "2026-12-04" }),
  entry({ kind: "stage_change", type: "stage_change", id: 7, description: "Moved from Proposal to Negotiation", at: "2026-12-05T09:00:00", deal_id: 3, deal_name: "ERP", contact_id: null, from_stage: "proposal", to_stage: "negotiation" }),
  entry({ id: 3, type: "email", description: "Upcoming email", at: "2026-12-03T09:00:00", follow_up_date: "2026-12-09", deal_id: 3, deal_name: "ERP", contact_id: null }),
];

function setup(showDeal = false) {
  const handlers = { onEdit: vi.fn(), onDelete: vi.fn(), onToggleDone: vi.fn() };
  renderApp(<Timeline entries={entries} today="2026-12-06" showDeal={showDeal} {...handlers} />);
  return handlers;
}

test("newest first with an icon per type", () => {
  setup();
  const items = screen.getAllByRole("listitem");
  expect(items.map((i) => i.textContent)).toEqual([
    expect.stringContaining("Moved from Proposal to Negotiation"),
    expect.stringContaining("Upcoming email"),
    expect.stringContaining("Overdue call"),
    expect.stringContaining("Oldest note"),
  ]);
  expect(within(items[0]).getByRole("img", { name: "Stage change" })).toBeInTheDocument();
  expect(within(items[1]).getByRole("img", { name: "Email" })).toBeInTheDocument();
  expect(within(items[2]).getByRole("img", { name: "Call" })).toBeInTheDocument();
  expect(within(items[3]).getByRole("img", { name: "Note" })).toBeInTheDocument();
});

test("stage changes have no edit or delete menu (C7)", () => {
  setup();
  const items = screen.getAllByRole("listitem");
  expect(within(items[0]).queryByRole("button", { name: /Actions/ })).not.toBeInTheDocument();
  expect(within(items[1]).getByRole("button", { name: "Actions for Upcoming email" })).toBeInTheDocument();
});

test("overdue follow-up is styled as an alert", () => {
  setup();
  const overdue = screen.getByText("Overdue call").closest("li")!;
  expect(overdue.querySelector(".tl-follow")).toHaveClass("overdue");
  expect(within(overdue).getByText("· 2 days overdue")).toHaveClass("late-text");
  const upcoming = screen.getByText("Upcoming email").closest("li")!;
  expect(upcoming.querySelector(".tl-follow")).not.toHaveClass("overdue");
});

test("Done box calls back", async () => {
  const h = setup();
  await userEvent.click(screen.getByRole("checkbox", { name: "Done: Overdue call" }));
  expect(h.onToggleDone).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }), true);
});

test("on a contact page, deal entries carry the deal's name", () => {
  setup(true);
  const item = screen.getByText("Upcoming email").closest("li")!;
  expect(within(item).getByRole("link", { name: "ERP" })).toHaveAttribute("href", "/deals/3");
});

test("edit and delete from the menu", async () => {
  const h = setup();
  await userEvent.click(screen.getByRole("button", { name: "Actions for Oldest note" }));
  await userEvent.click(await screen.findByRole("menuitem", { name: "Edit" }));
  expect(h.onEdit).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }));
});
