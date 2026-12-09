// R-GEN-3 / criterion 2: `npm run seed` brings back the sample data.
import { execSync } from "node:child_process";
import { expect, rowMenu, test } from "./fixtures";

test("npm run seed restores the sample data", async ({ page }) => {
  execSync("npm run seed", { env: process.env, stdio: "pipe" });
  await page.goto("/organizations");
  await expect(page.getByText("15 organizations")).toBeVisible();

  await rowMenu(page, "Harbor Health", "Delete");
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("14 organizations")).toBeVisible();

  const out = execSync("npm run seed", { env: process.env, encoding: "utf8" });
  expect(out).toContain("reset to the sample data");
  await page.reload();
  await expect(page.getByText("15 organizations")).toBeVisible();
  await expect(page.getByRole("row", { name: /Harbor Health/ })).toBeVisible();
  await page.goto("/contacts");
  await expect(page.getByText("40 contacts")).toBeVisible();
  await page.goto("/deals");
  await expect(page.getByText("30 deals")).toBeVisible();
});
