// Criterion 7: full-page screenshots of every screen and dialog, for review by eye,
// saved in test-results/screens/. Also checks the dashboard has its three visuals.
import type { Page } from "@playwright/test";
import { expect, panel, reseed, rowMenu, test } from "./fixtures";

test.beforeAll(() => reseed());

const shot = (page: Page, name: string) =>
  page.screenshot({ path: `test-results/screens/${name}.png`, fullPage: true, animations: "disabled" });

async function settle(page: Page) {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
}

test("screens", async ({ page }) => {
  await page.goto("/");
  await settle(page);
  await expect(page.locator(".recharts-area-curve")).toBeVisible(); // line chart
  await expect(page.locator(".recharts-bar-rectangle").first()).toBeVisible(); // bar chart
  await expect(page.getByRole("list", { name: "Sales funnel" })).toBeVisible(); // pipeline visual
  await shot(page, "01-dashboard");

  for (const [n, path] of [
    ["02-organizations", "/organizations"],
    ["03-contacts", "/contacts"],
    ["04-deals", "/deals"],
    ["05-pipeline", "/pipeline"],
  ] as const) {
    await page.goto(path);
    await settle(page);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await shot(page, n);
  }

  await page.goto("/organizations");
  await page.getByRole("row", { name: /Northwind Logistics/ }).click();
  await settle(page);
  await shot(page, "06-organization");

  await page.getByRole("region", { name: "Contacts" }).getByRole("link").first().click();
  await settle(page);
  await shot(page, "07-contact");

  await page.goto("/pipeline");
  await page.getByRole("button", { name: "Cloud migration" }).click();
  await settle(page);
  await shot(page, "08-deal");
});

test("dialogs and panels", async ({ page }) => {
  await page.goto("/deals");
  await settle(page);
  await page.getByRole("button", { name: "Add deal" }).click();
  await panel(page).getByRole("button", { name: "Save" }).click();
  await expect(panel(page).getByText("Name is required")).toBeVisible();
  await shot(page, "10-deal-form-errors");
  await page.keyboard.press("Escape");

  await rowMenu(page, "Cloud migration", "Edit");
  await panel(page).getByLabel("Organization").selectOption({ label: "Vantage Capital" });
  await expect(panel(page).getByRole("status")).toBeVisible();
  await shot(page, "11-deal-form-main-contact-warning");
  await page.keyboard.press("Escape");
  await expect(page.getByText("You have unsaved changes. Discard them?")).toBeVisible();
  await shot(page, "12-unsaved-changes");
  await page.getByRole("button", { name: "Discard" }).click();

  await rowMenu(page, "Cloud migration", "Delete");
  await expect(page.getByRole("alertdialog")).toContainText("will be deleted");
  await shot(page, "13-delete-deal");
  await page.getByRole("button", { name: "Cancel" }).click();

  await page.goto("/contacts");
  await settle(page);
  await rowMenu(page, "Dana Ortiz", "Edit");
  await shot(page, "14-contact-form");
  await page.keyboard.press("Escape");

  await page.goto("/organizations");
  await settle(page);
  await rowMenu(page, "Harbor Health", "Delete");
  await expect(page.getByRole("alertdialog")).toContainText("without an organization");
  await shot(page, "15-delete-organization");
  await page.getByRole("button", { name: "Cancel" }).click();

  await page.goto("/contacts");
  await page.getByRole("row", { name: /Dana Ortiz/ }).click();
  await page.getByRole("button", { name: "Log activity" }).click();
  await shot(page, "16-log-activity");
});
