// Criterion 2: add, search, sort, edit and delete from each table; changes survive reload and restart.
import { expect, firstColumn, panel, readFromFreshBackend, reseed, rowMenu, test, toast } from "./fixtures";

test.beforeAll(() => reseed());

test("organizations", async ({ page }) => {
  await page.goto("/organizations");
  await expect(page.getByText("15 organizations")).toBeVisible();

  await page.getByRole("button", { name: "Add organization" }).click();
  await panel(page).getByRole("button", { name: "Save" }).click();
  await expect(panel(page).getByText("Name is required")).toBeVisible();
  await panel(page).getByLabel("Name").fill("Zephyr Labs");
  await panel(page).getByLabel("Industry").fill("Software");
  await panel(page).getByRole("button", { name: "Save" }).click();
  await expect(toast(page, "Organization saved")).toBeVisible();
  await expect(page.getByText("16 organizations")).toBeVisible();

  await page.getByRole("searchbox").fill("zephyr");
  await expect(page.getByText("1 organization", { exact: true })).toBeVisible();
  await page.getByRole("searchbox").fill("");

  await page.getByRole("button", { name: "Name", exact: true }).click();
  expect((await firstColumn(page))[0]).toBe("Bluewater Freight");
  await page.getByRole("button", { name: /^Name/ }).click();
  expect((await firstColumn(page))[0]).toBe("Zephyr Labs");

  await rowMenu(page, "Zephyr Labs", "Edit");
  await panel(page).getByLabel("Industry").fill("Finance");
  await panel(page).getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("row", { name: /Zephyr Labs/ })).toContainText("Finance");

  await page.reload();
  await expect(page.getByRole("row", { name: /Zephyr Labs/ })).toContainText("Finance");
  const fresh = await readFromFreshBackend<{ name: string; industry: string }[]>("/organizations");
  expect(fresh.find((o) => o.name === "Zephyr Labs")?.industry).toBe("Finance");

  await rowMenu(page, "Northwind Logistics", "Delete");
  const dialog = page.getByRole("alertdialog", { name: "Delete Northwind Logistics?" });
  await expect(dialog).toContainText("3 contacts and 2 deals will be kept without an organization.");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("row", { name: /Northwind Logistics/ })).toBeVisible();
  await rowMenu(page, "Northwind Logistics", "Delete");
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(toast(page, "Organization deleted")).toBeVisible();
  await page.reload();
  await expect(page.getByText("15 organizations")).toBeVisible();
  await expect(page.getByRole("row", { name: /Northwind Logistics/ })).toHaveCount(0);
  // its contacts are kept, with no organization
  await page.goto("/contacts");
  await expect(page.getByRole("row", { name: /Dana Ortiz/ })).toBeVisible();
});

test("contacts", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "Add contact" }).click();
  await panel(page).getByLabel("Name").fill("Zoe Quinn");
  await panel(page).getByLabel("Email").fill("zoe@");
  await panel(page).getByRole("button", { name: "Save" }).click();
  await expect(panel(page).getByText("Enter a valid email address")).toBeVisible();
  await panel(page).getByLabel("Email").fill("zoe@brambleretail.example");
  await panel(page).getByLabel("Organization").selectOption({ label: "Bramble Retail" });
  await panel(page).getByLabel("Status").selectOption("qualified");
  await panel(page).getByRole("button", { name: "Save" }).click();
  await expect(toast(page, "Contact saved")).toBeVisible();

  await page.getByRole("searchbox").fill("ZOE");
  await expect(page.getByText("1 contact", { exact: true })).toBeVisible();
  await expect(page.getByRole("row", { name: /Zoe Quinn/ })).toContainText("Bramble Retail");
  await page.getByRole("searchbox").fill("");

  await page.getByRole("button", { name: "Organization", exact: true }).click();
  await page.getByRole("button", { name: /^Organization/ }).click(); // descending: blanks go last
  const orgs = await page.locator("table tbody tr td:nth-child(2)").allInnerTexts();
  expect(orgs[0]).toBe("Vantage Capital");

  await rowMenu(page, "Zoe Quinn", "Edit");
  await panel(page).getByLabel("Status").selectOption("customer");
  await panel(page).getByLabel("Job title").fill("Buyer");
  await panel(page).getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("row", { name: /Zoe Quinn/ })).toContainText("Customer");

  await page.reload();
  await expect(page.getByRole("row", { name: /Zoe Quinn/ })).toContainText("Buyer");
  const fresh = await readFromFreshBackend<{ name: string; status: string }[]>("/contacts");
  expect(fresh.find((c) => c.name === "Zoe Quinn")?.status).toBe("customer");

  await rowMenu(page, "Zoe Quinn", "Delete");
  await expect(page.getByRole("alertdialog", { name: "Delete Zoe Quinn?" })).toContainText("They have no activities.");
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(toast(page, "Contact deleted")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("row", { name: /Zoe Quinn/ })).toHaveCount(0);
});

test("deals", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  await panel(page).getByLabel("Name").fill("Zeta rollout");
  await panel(page).getByLabel("Organization").selectOption({ label: "Bramble Retail" });
  await panel(page).getByLabel("Main contact").selectOption({ label: "Felix Brandt" });
  await panel(page).getByLabel("Stage").selectOption("proposal");
  await panel(page).getByLabel("Value (USD)").fill("12,345");
  await panel(page).getByRole("button", { name: "Save" }).click();
  await expect(toast(page, "Deal saved")).toBeVisible();

  await page.getByRole("searchbox").fill("zeta");
  const row = page.getByRole("row", { name: /Zeta rollout/ });
  await expect(page.getByText("1 deal", { exact: true })).toBeVisible();
  await expect(row).toContainText("$12,345");
  await expect(row).toContainText("50%");
  await expect(row).toContainText("Felix Brandt");
  await page.getByRole("searchbox").fill("");

  await page.getByRole("button", { name: "Value (USD)" }).click();
  await page.getByRole("button", { name: /^Value/ }).click();
  expect((await firstColumn(page))[0]).toBe("Dispensing robots"); // $180,000

  await rowMenu(page, "Zeta rollout", "Edit");
  await panel(page).getByLabel("Value (USD)").fill("20000");
  await panel(page).getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("row", { name: /Zeta rollout/ })).toContainText("$20,000");

  await page.reload();
  await expect(page.getByRole("row", { name: /Zeta rollout/ })).toContainText("$10,000"); // expected at 50%
  const fresh = await readFromFreshBackend<{ name: string; value: number }[]>("/deals");
  expect(fresh.find((d) => d.name === "Zeta rollout")?.value).toBe(2_000_000);

  await rowMenu(page, "Zeta rollout", "Delete");
  await expect(page.getByRole("alertdialog", { name: "Delete Zeta rollout?" })).toContainText("Its stage history will be deleted.");
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(toast(page, "Deal deleted")).toBeVisible();
  await page.reload();
  await expect(page.getByText("30 deals")).toBeVisible();
});
