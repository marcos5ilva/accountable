import { defineConfig } from "@playwright/test";
import { tmpdir } from "node:os";
import { join } from "node:path";

// The e2e tests run against their own database, never yours.
const dbPath = process.env.ACCOUNTABLE_DB ?? join(tmpdir(), `accountable-e2e-${process.pid}.db`);
process.env.ACCOUNTABLE_DB = dbPath;
const apiPort = "8765";
const webPort = "5765";

export default defineConfig({
  testDir: "e2e",
  testIgnore: ["perf.spec.ts"],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  reporter: [["list"]],
  use: {
    channel: "chrome",
    baseURL: `http://127.0.0.1:${webPort}`,
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node scripts/dev.mjs --test",
    url: `http://127.0.0.1:${webPort}`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      ACCOUNTABLE_DB: dbPath,
      ACCOUNTABLE_API_PORT: apiPort,
      ACCOUNTABLE_WEB_PORT: webPort,
    },
  },
});
