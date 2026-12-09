import { test, expect } from "./fixtures";

const ROUTES = ["/", "/organizations", "/contacts", "/deals", "/pipeline", "/organizations/1", "/contacts/1", "/deals/1"];

for (const route of ROUTES) {
  test(`shell renders ${route} with no console errors`, async ({ page }) => {
    await page.goto(route);
    await expect(page.getByRole("navigation", { name: "Sections" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  });
}

test("fonts are bundled, not fetched from the internet (R-GEN-5)", async ({ page }) => {
  const external: string[] = [];
  page.on("request", (r) => {
    const host = new URL(r.url()).hostname;
    if (host !== "127.0.0.1" && host !== "localhost") external.push(r.url());
  });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  const loaded = await page.evaluate(() => [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family));
  expect(loaded.join(",")).toContain("Instrument Sans");
  expect(external).toEqual([]);
});
