import { test as base, expect, type Page } from "@playwright/test";
import { execSync, spawn } from "node:child_process";

// Every test fails if the page logs a console error or throws (criterion 8, R-GEN-7).
export const test = base.extend<{ consoleGuard: void }>({
  consoleGuard: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
      });
      page.on("pageerror", (err) => errors.push(`page error: ${err.message}`));
      await use();
      expect(errors, "browser console errors").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** Put the sample data back (the same command as `npm run seed`). */
export function reseed(extra = "") {
  execSync(`uv run python -m backend.app.seed --reset ${extra}`, { env: process.env, stdio: "pipe" });
}

/** Start a second, fresh backend on the same database file and read from it: proves changes are on disk. */
export async function readFromFreshBackend<T>(path: string): Promise<T> {
  const port = 8799;
  const proc = spawn("uv", ["run", "uvicorn", "backend.app.main:app", "--host", "127.0.0.1", "--port", String(port)], {
    env: process.env,
    stdio: "ignore",
  });
  try {
    for (let i = 0; i < 100; i++) {
      try {
        const r = await fetch(`http://127.0.0.1:${port}/api${path}`);
        if (r.ok) return (await r.json()) as T;
      } catch {
        /* not up yet */
      }
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error("fresh backend did not start");
  } finally {
    proc.kill();
  }
}

export const panel = (page: Page) => page.getByRole("dialog");

export async function rowMenu(page: Page, name: string, action: "Edit" | "Delete") {
  await page.getByRole("button", { name: `Actions for ${name}` }).click();
  await page.getByRole("menuitem", { name: action }).click();
}

/** Names in the first column of the table, top to bottom. */
export async function firstColumn(page: Page) {
  return page.locator("table tbody tr td:first-child").allInnerTexts();
}

/** The visible toast with this text (Radix also repeats it for screen readers). */
export const toast = (page: Page, text: string | RegExp) => page.locator(".toast").filter({ hasText: text });
