// Criterion 1: the app opens on the Dashboard with sample data on every screen.
import { expect, reseed, test } from "./fixtures";

test.beforeAll(() => reseed());

test("lands on the dashboard with every section filled", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Dashboard" })).toHaveClass(/active/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("won so far this month");
  for (const id of ["kpi-won-12", "kpi-open", "kpi-expected"]) {
    await expect(page.getByTestId(id).locator(".v")).not.toHaveText("$0");
  }
  await expect(page.getByTestId("kpi-win-rate").locator(".v")).toHaveText(/\d+%/);
  // line chart, bar chart and the pipeline visuals
  await expect(page.locator(".recharts-area-curve")).toBeVisible();
  await expect(page.locator(".recharts-bar-rectangle").first()).toBeVisible();
  await expect(page.getByRole("list", { name: "Sales funnel" }).getByRole("listitem")).toHaveCount(5);
  await expect(page.locator(".recharts-pie-sector").first()).toBeVisible();
  await expect(page.getByRole("tab", { name: /Overdue · [1-9]/ })).toBeVisible();
  await expect(page.getByRole("tab", { name: /Coming up · [1-9]/ })).toBeVisible();
  await expect(page.getByRole("region", { name: "Recent activity" }).getByRole("listitem")).toHaveCount(15);
});

test("every other screen has sample data", async ({ page }) => {
  await page.goto("/organizations");
  await expect(page.getByText("15 organizations")).toBeVisible();
  await page.goto("/contacts");
  await expect(page.getByText("40 contacts")).toBeVisible();
  await page.goto("/deals");
  await expect(page.getByText("30 deals")).toBeVisible();
  await page.goto("/pipeline");
  await expect(page.locator("[data-deal-id]")).toHaveCount(30);
  await page.getByRole("button", { name: "Cloud migration" }).click();
  await expect(page.getByRole("list", { name: "Timeline" }).getByRole("listitem").first()).toBeVisible();
});
