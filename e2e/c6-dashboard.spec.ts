// Criterion 6: dashboard figures match the data and follow a deal marked won and a new follow-up.
import type { Page } from "@playwright/test";
import { expect, panel, reseed, test, toast } from "./fixtures";

interface Deal {
  id: number;
  name: string;
  stage: string;
  value: number;
  close_date: string | null;
  probability: number;
}

test.beforeAll(() => reseed());

const usd = (cents: number) => "$" + Math.round(cents / 100).toLocaleString("en-US");
const isoDate = (d: Date) =>
  [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
const tomorrow = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return isoDate(d);
};
const OPEN = ["new", "qualified", "proposal", "negotiation"];

/** The figures worked out independently from the deals list. */
async function figuresFromDeals(page: Page) {
  const deals: Deal[] = await (await page.request.get("/api/deals")).json();
  const month = isoDate(new Date()).slice(0, 7);
  const open = deals.filter((d) => OPEN.includes(d.stage));
  return {
    deals,
    open: open.reduce((s, d) => s + d.value, 0),
    expected: open.reduce((s, d) => s + Math.floor((d.value * d.probability + 50) / 100), 0),
    wonThisMonth: deals
      .filter((d) => d.stage === "won" && d.close_date?.startsWith(month))
      .reduce((s, d) => s + d.value, 0),
  };
}

test("figures match the data, and follow a won deal and a new follow-up", async ({ page }) => {
  let f = await figuresFromDeals(page);
  await page.goto("/");
  await expect(page.getByTestId("kpi-open").locator(".v")).toHaveText(usd(f.open));
  await expect(page.getByTestId("kpi-expected").locator(".v")).toHaveText(usd(f.expected));
  await expect(page.getByTestId("won-this-month")).toHaveText(usd(f.wonThisMonth));

  // Mark a deal Won from its page.
  const target = f.deals.find((d) => d.name === "Fleet tracking")!;
  await page.goto(`/deals/${target.id}`);
  await page.getByRole("button", { name: "Edit" }).click();
  await panel(page).getByLabel("Stage").selectOption("won");
  await panel(page).getByRole("button", { name: "Save" }).click();
  await expect(toast(page, "Deal saved")).toBeVisible();

  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page.getByTestId("won-this-month")).toHaveText(usd(f.wonThisMonth + target.value));
  await expect(page.getByTestId("kpi-open").locator(".v")).toHaveText(usd(f.open - target.value));
  await expect(page.getByRole("region", { name: "Recent activity" }).getByRole("listitem").first()).toContainText(
    "Moved from Qualified to Won",
  );
  f = await figuresFromDeals(page);
  await expect(page.getByTestId("kpi-expected").locator(".v")).toHaveText(usd(f.expected));

  // Add a follow-up due tomorrow: it shows in Coming up, and Done takes it off.
  const before = await page.getByRole("tab", { name: /Coming up/ }).innerText();
  const n = Number(before.replace(/\D/g, ""));
  await page.goto(`/deals/${target.id}`);
  await page.getByRole("button", { name: "Log activity" }).click();
  await panel(page).getByLabel("Description").fill("Send the kickoff agenda");
  await panel(page).getByLabel("Follow-up date").fill(tomorrow());
  await panel(page).getByRole("button", { name: "Log activity" }).click();
  await expect(toast(page, "Activity logged")).toBeVisible();

  await page.getByRole("link", { name: "Dashboard" }).click();
  await page.getByRole("tab", { name: /Coming up/ }).click();
  await expect(page.getByRole("tab", { name: /Coming up/ })).toHaveText(`Coming up · ${n + 1}`);
  const item = page.getByRole("tabpanel").getByRole("listitem").filter({ hasText: "Send the kickoff agenda" });
  await expect(item).toContainText("Tomorrow");
  await expect(item.getByRole("link", { name: "Fleet tracking" })).toBeVisible();
  await item.getByRole("button", { name: "Mark done: Send the kickoff agenda" }).click();
  await expect(toast(page, "Follow-up marked done")).toBeVisible();
  await expect(page.getByRole("region", { name: "Follow-ups" }).getByText("Send the kickoff agenda")).toHaveCount(0);
  await expect(page.getByRole("tab", { name: /Coming up/ })).toHaveText(`Coming up · ${n}`);
});
