// Criterion 4: drag between and within columns, order kept, totals move at once, Won/Lost, add in column, late.
import type { Locator, Page } from "@playwright/test";
import { expect, panel, reseed, test, toast } from "./fixtures";

test.beforeAll(() => reseed());
// Tall enough that the Won and Lost drop areas are on screen while dragging.
test.use({ viewport: { width: 1440, height: 1500 } });

const column = (page: Page, stage: string) => page.getByRole("region", { name: `${stage} column` });
const card = (page: Page, name: string) => page.locator(`[aria-label="${name}"][data-deal-id]`);
async function order(page: Page, stage: string) {
  await expect(page.locator("[data-deal-id]").first()).toBeVisible();
  return column(page, stage).locator("[data-deal-id]").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
}
const money = (s: string) => Number(s.replace(/[^0-9]/g, ""));
const summaryFigure = async (page: Page, label: string) =>
  money(await page.getByRole("region", { name: "Pipeline summary" }).locator(".pipe-kpi", { hasText: label }).locator(".v").innerText());

/** Drag with small mouse steps so dnd-kit's pointer sensor follows. */
async function drag(page: Page, source: Locator, target: Locator, where: "top" | "middle" | "bottom" = "middle") {
  const s = (await source.boundingBox())!;
  const t = (await target.boundingBox())!;
  const sx = s.x + s.width / 2;
  const sy = s.y + s.height / 2;
  const ty = where === "top" ? t.y + 6 : where === "bottom" ? t.y + t.height - 6 : t.y + t.height / 2;
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  await page.mouse.move(sx, sy + 12, { steps: 4 });
  await page.mouse.move(t.x + t.width / 2, ty, { steps: 25 });
  await page.mouse.move(t.x + t.width / 2, ty + 2, { steps: 3 });
  await page.mouse.up();
}

test("drag between columns changes stage and probability; totals change at once; order survives reload", async ({ page }) => {
  await page.goto("/pipeline");
  const expectedBefore = await summaryFigure(page, "Expected revenue");
  const openBefore = await summaryFigure(page, "Open pipeline");
  await expect(column(page, "Qualified").getByTestId("count-qualified")).toHaveText("4");

  await drag(page, card(page, "Warehouse scanners rollout"), card(page, "Fleet tracking"), "top");
  await expect(column(page, "Qualified").getByTestId("count-qualified")).toHaveText("5");
  await expect(column(page, "New").getByTestId("count-new")).toHaveText("4");
  // $24,000 moves from 10% to 25%: expected revenue +$3,600, open value unchanged.
  await expect.poll(() => summaryFigure(page, "Expected revenue")).toBe(expectedBefore + 3_600);
  expect(await summaryFigure(page, "Open pipeline")).toBe(openBefore);

  const qualified = await order(page, "Qualified");
  expect(qualified).toContain("Warehouse scanners rollout");
  await page.waitForLoadState("networkidle");
  await page.reload();
  expect(await order(page, "Qualified")).toEqual(qualified);

  await page.goto("/deals");
  const row = page.getByRole("row", { name: /Warehouse scanners rollout/ });
  await expect(row).toContainText("Qualified");
  await expect(row).toContainText("25%");
});

test("a card dropped higher in its own column stays there after reload", async ({ page }) => {
  await page.goto("/pipeline");
  const before = await order(page, "Proposal");
  const last = before[before.length - 1]!;
  await drag(page, card(page, last), card(page, before[0]!), "top");
  await expect.poll(() => order(page, "Proposal")).toEqual([last, ...before.slice(0, -1)]);
  await page.waitForLoadState("networkidle");
  await page.reload();
  expect(await order(page, "Proposal")).toEqual([last, ...before.slice(0, -1)]);

  // and lower again: drop the top card at the bottom of the column
  await drag(page, card(page, last), column(page, "Proposal").locator(".col-cards"), "bottom");
  await expect.poll(() => order(page, "Proposal")).toEqual(before);
  await page.waitForLoadState("networkidle");
  await page.reload();
  expect(await order(page, "Proposal")).toEqual(before);
});

test("drag to Won closes the deal; dragging it back out reopens it", async ({ page }) => {
  await page.goto("/pipeline");
  const openBefore = await summaryFigure(page, "Open pipeline");
  const wonCount = Number(await column(page, "Won").getByTestId("count-won").innerText());

  await drag(page, card(page, "Inventory analytics"), column(page, "Won").locator(".drop-zone"));
  await expect(column(page, "Won").getByTestId("count-won")).toHaveText(String(wonCount + 1));
  await expect.poll(() => summaryFigure(page, "Open pipeline")).toBe(openBefore - 46_000);
  await expect(column(page, "Won").getByText("Inventory analytics")).toBeVisible();
  await page.waitForLoadState("networkidle");

  await page.goto("/deals");
  const row = page.getByRole("row", { name: /Inventory analytics/ });
  await expect(row).toContainText("Won");
  await expect(row).toContainText("100%");
  const today = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" });
  await expect(row).toContainText(today);

  await page.goto("/pipeline");
  await drag(page, card(page, "Inventory analytics"), card(page, "Lab results integration"), "bottom");
  await expect(column(page, "Negotiation").getByText("Inventory analytics")).toBeVisible();
  await expect.poll(() => summaryFigure(page, "Open pipeline")).toBe(openBefore);
  await page.waitForLoadState("networkidle");
  await page.goto("/deals");
  await expect(page.getByRole("row", { name: /Inventory analytics/ })).toContainText("75%");
  await expect(page.getByRole("row", { name: /Inventory analytics/ })).not.toContainText("Late");
});

test("drag to Lost", async ({ page }) => {
  await page.goto("/pipeline");
  const lost = Number(await column(page, "Lost").getByTestId("count-lost").innerText());
  await drag(page, card(page, "Guest Wi-Fi upgrade"), column(page, "Lost").locator(".drop-zone"));
  await expect(column(page, "Lost").getByTestId("count-lost")).toHaveText(String(lost + 1));
});

test("a deal added from a column's + starts at that stage", async ({ page }) => {
  await page.goto("/pipeline");
  await page.getByRole("button", { name: "Add deal at Proposal" }).click();
  await expect(panel(page).getByLabel("Stage")).toHaveValue("proposal");
  await panel(page).getByLabel("Name").fill("Column deal");
  await panel(page).getByLabel("Value (USD)").fill("5000");
  await panel(page).getByRole("button", { name: "Save" }).click();
  await expect(toast(page, "Deal saved")).toBeVisible();
  await expect(column(page, "Proposal").getByText("Column deal")).toBeVisible();
});

test("late deals stand out", async ({ page }) => {
  await page.goto("/pipeline");
  const late = card(page, "Cloud migration");
  await expect(late.getByText("Late")).toBeVisible();
  await expect(late.locator(".late-dot")).toBeVisible();
  await expect(card(page, "ERP integration").getByText("Late")).toHaveCount(0);
});
