// Criterion 3: contacts filtered by status; each record page shows its linked records.
import { expect, reseed, test } from "./fixtures";

interface Contact { id: number; name: string; status: string; organization_id: number | null }
interface Deal { id: number; name: string; organization_id: number | null; main_contact_id: number | null; organization_name: string; main_contact_name: string }

test.beforeAll(() => reseed());

test("contacts filtered by each status", async ({ page }) => {
  await page.goto("/contacts");
  const filter = page.getByRole("group", { name: "Filter by status" });
  for (const [label, n] of [["Lead", 15], ["Qualified", 12], ["Customer", 13], ["All", 40]] as const) {
    await filter.getByRole("button", { name: new RegExp(`^${label}`) }).click();
    await expect(filter.getByRole("button", { name: new RegExp(`^${label}`) })).toHaveText(`${label} ${n}`);
    await expect(page.getByText(`${n} contacts`)).toBeVisible();
    if (label !== "All") {
      const chips = await page.locator("table tbody tr td:nth-child(6)").allInnerTexts();
      expect(new Set(chips)).toEqual(new Set([label]));
    }
  }
});

test("organization page shows its contacts and deals", async ({ page, request }) => {
  const contacts: Contact[] = await (await request.get("/api/contacts")).json();
  const deals: Deal[] = await (await request.get("/api/deals")).json();
  await page.goto("/organizations");
  await page.getByRole("row", { name: /Harbor Health/ }).click();
  await expect(page.getByRole("heading", { name: "Harbor Health" })).toBeVisible();
  const orgId = Number(page.url().split("/").pop());
  const mine = contacts.filter((c) => c.organization_id === orgId);
  const theirDeals = deals.filter((d) => d.organization_id === orgId);
  expect(mine.length).toBeGreaterThan(0);
  for (const c of mine) await expect(page.getByRole("region", { name: "Contacts" }).getByRole("link", { name: c.name })).toBeVisible();
  for (const d of theirDeals) await expect(page.getByRole("region", { name: "Deals" }).getByRole("link", { name: d.name })).toBeVisible();
});

test("contact page shows its organization and deals; deal page links to both", async ({ page, request }) => {
  const deals: Deal[] = await (await request.get("/api/deals")).json();
  const d = deals.find((x) => x.name === "Cloud migration")!;
  await page.goto(`/contacts/${d.main_contact_id}`);
  await expect(page.getByRole("heading", { name: d.main_contact_name })).toBeVisible();
  await expect(page.getByRole("region", { name: "Details" }).getByRole("link", { name: d.organization_name })).toBeVisible();
  await page.getByRole("region", { name: "Deals" }).getByRole("link", { name: "Cloud migration" }).click();

  await expect(page.getByRole("heading", { name: "Cloud migration" })).toBeVisible();
  const details = page.getByRole("region", { name: "Details" });
  await expect(details.getByRole("link", { name: d.main_contact_name })).toBeVisible();
  await details.getByRole("link", { name: d.organization_name }).click();
  await expect(page.getByRole("heading", { name: d.organization_name })).toBeVisible();
  await page.goBack();
  await details.getByRole("link", { name: d.main_contact_name }).click();
  await expect(page.getByRole("heading", { name: d.main_contact_name })).toBeVisible();
});
