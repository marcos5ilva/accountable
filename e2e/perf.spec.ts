// R-GEN-6: with 3,000 records of each kind, lists load in under 1 s and
// search, sort and filter answer in under 100 ms. Run by `npm run test:perf` (part of `npm test`).
import type { Page } from "@playwright/test";
import { expect, reseed, test } from "./fixtures";

const N = 3000;
const LOAD_MS = 1000;
const INTERACT_MS = 100;

test.beforeAll(() => reseed(`--perf ${N}`));

/** Time in the page from an action until the row count text changes. */
async function timeUntilCountChanges(page: Page, action: "search" | "sort" | "filter", arg: string): Promise<number> {
  return page.evaluate(
    async ({ action, arg }) => {
      const count = document.querySelector(".toolbar .muted.num")!;
      const before = count.textContent;
      const t0 = performance.now();
      if (action === "search") {
        const input = document.querySelector<HTMLInputElement>('.toolbar input[type="search"]')!;
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, arg);
        input.dispatchEvent(new Event("input", { bubbles: true }));
      } else if (action === "sort") {
        [...document.querySelectorAll<HTMLButtonElement>("th button")].find((b) => b.textContent?.trim() === arg)!.click();
      } else {
        [...document.querySelectorAll<HTMLButtonElement>(".segmented button")].find((b) => b.textContent?.startsWith(arg))!.click();
      }
      await new Promise<void>((resolve) => {
        const sorted = () => document.querySelector('th[aria-sort="ascending"]') !== null;
        const check = () =>
          (action === "sort" ? sorted() : count.textContent !== before) ? resolve() : requestAnimationFrame(check);
        check();
      });
      return performance.now() - t0;
    },
    { action, arg },
  );
}

async function loadTime(page: Page, link: string, text: string) {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const t0 = Date.now();
  await page.getByRole("link", { name: link, exact: true }).click();
  await expect(page.getByText(text, { exact: true })).toBeVisible({ timeout: 10_000 });
  return Date.now() - t0;
}

for (const [link, noun] of [
  ["Organizations", "organizations"],
  ["Contacts", "contacts"],
  ["Deals", "deals"],
] as const) {
  test(`${link}: load, search and sort with ${N} rows`, async ({ page }) => {
    const ms = await loadTime(page, link, `3,000 ${noun}`);
    console.log(`${link} list loaded in ${ms} ms`);
    expect(ms).toBeLessThan(LOAD_MS);

    const search = await timeUntilCountChanges(page, "search", "17");
    console.log(`${link} search: ${search.toFixed(1)} ms`);
    expect(search).toBeLessThan(INTERACT_MS);
    await page.getByRole("searchbox").fill("");
    await expect(page.getByText(`3,000 ${noun}`, { exact: true })).toBeVisible();

    const sort = await timeUntilCountChanges(page, "sort", "Name");
    console.log(`${link} sort: ${sort.toFixed(1)} ms`);
    expect(sort).toBeLessThan(INTERACT_MS);
  });
}

test("Contacts: status filter with 3000 rows", async ({ page }) => {
  await page.goto("/contacts");
  await expect(page.getByText("3,000 contacts", { exact: true })).toBeVisible();
  const ms = await timeUntilCountChanges(page, "filter", "Customer");
  console.log(`Contacts filter: ${ms.toFixed(1)} ms`);
  expect(ms).toBeLessThan(INTERACT_MS);
});

test("Pipeline and Dashboard load without errors", async ({ page }) => {
  let t0 = Date.now();
  await page.goto("/pipeline");
  await expect(page.locator("[data-deal-id]").first()).toBeVisible({ timeout: 20_000 });
  console.log(`Pipeline loaded in ${Date.now() - t0} ms`);
  t0 = Date.now();
  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page.locator(".recharts-area-curve")).toBeVisible({ timeout: 20_000 });
  console.log(`Dashboard loaded in ${Date.now() - t0} ms`);
});
