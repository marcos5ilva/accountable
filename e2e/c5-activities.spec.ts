// Criterion 5: activities and follow-ups in timelines, newest first, plus stage-change entries.
import { expect, panel, reseed, test, toast } from "./fixtures";
import type { Page } from "@playwright/test";

interface Deal { id: number; name: string; main_contact_id: number; main_contact_name: string }

test.beforeAll(() => reseed());

async function logActivity(page: Page, type: "Note" | "Call" | "Email", description: string, followUp?: string) {
  await page.getByRole("button", { name: "Log activity" }).click();
  await panel(page).getByRole("radio", { name: type }).click();
  await panel(page).getByLabel("Description").fill(description);
  if (followUp) await panel(page).getByLabel("Follow-up date").fill(followUp);
  await panel(page).getByRole("button", { name: "Log activity" }).click();
  await expect(toast(page, "Activity logged").last()).toBeVisible();
  await expect(panel(page)).toHaveCount(0);
}

const timelineItems = (page: Page) => page.getByRole("list", { name: "Timeline" }).getByRole("listitem");

function isoInDays(n: number) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

test("log, order, edit and delete on a contact and a deal", async ({ page, request }) => {
  const deals: Deal[] = await (await request.get("/api/deals")).json();
  const deal = deals.find((d) => d.name === "ERP integration")!;

  await page.goto(`/contacts/${deal.main_contact_id}`);
  await logActivity(page, "Note", "Met at the trade show");
  await logActivity(page, "Call", "Called about the rollout plan");
  await logActivity(page, "Email", "Sent the pricing sheet", isoInDays(3));
  const first3 = (await timelineItems(page).allInnerTexts()).slice(0, 3);
  expect(first3[0]).toContain("Sent the pricing sheet");
  expect(first3[0]).toContain("Follow up");
  expect(first3[1]).toContain("Called about the rollout plan");
  expect(first3[2]).toContain("Met at the trade show");

  // On the deal: logged there, shown on the main contact's timeline with the deal's name.
  await page.goto(`/deals/${deal.id}`);
  await logActivity(page, "Call", "Negotiated payment terms", isoInDays(1));
  await expect(timelineItems(page).first()).toContainText("Negotiated payment terms");

  // A stage change adds "Moved from X to Y" by itself.
  await page.getByRole("button", { name: "Edit" }).click();
  await panel(page).getByLabel("Stage").selectOption("negotiation");
  await panel(page).getByRole("button", { name: "Save" }).click();
  await expect(timelineItems(page).first()).toContainText("Moved from Proposal to Negotiation");
  await expect(timelineItems(page).first().getByRole("button", { name: /Actions/ })).toHaveCount(0);

  await page.goto(`/contacts/${deal.main_contact_id}`);
  const items = timelineItems(page);
  await expect(items.nth(0)).toContainText("Moved from Proposal to Negotiation");
  await expect(items.nth(0).getByRole("link", { name: "ERP integration" })).toBeVisible();
  await expect(items.nth(1)).toContainText("Negotiated payment terms");
  await expect(items.nth(1).getByRole("link", { name: "ERP integration" })).toBeVisible();

  // Edit and delete an activity.
  await page.getByRole("button", { name: "Actions for Met at the trade show" }).click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  await panel(page).getByLabel("Description").fill("Met at the trade show in Austin");
  await panel(page).getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Met at the trade show in Austin")).toBeVisible();

  await page.getByRole("button", { name: "Actions for Called about the rollout plan" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Called about the rollout plan")).toHaveCount(0);

  // Mark a follow-up done from the timeline; it stays after reload.
  await page.getByRole("checkbox", { name: "Done: Sent the pricing sheet" }).check();
  await expect(toast(page, "Follow-up marked done")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("checkbox", { name: "Done: Sent the pricing sheet" })).toBeChecked();
});
