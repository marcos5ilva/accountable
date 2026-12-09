import { defineConfig } from "@playwright/test";
import { tmpdir } from "node:os";
import { join } from "node:path";
import base from "./playwright.config";

// The performance test (R-GEN-6) on its own temporary database and ports.
const dbPath = process.env.ACCOUNTABLE_PERF_DB ?? join(tmpdir(), `accountable-perf-${process.pid}.db`);
process.env.ACCOUNTABLE_PERF_DB = dbPath;
process.env.ACCOUNTABLE_DB = dbPath;
const apiPort = "8766";
const webPort = "5766";

export default defineConfig({
  ...base,
  testIgnore: [],
  testMatch: ["perf.spec.ts"],
  outputDir: "test-results/perf", // keeps the e2e screenshots in test-results/screens
  timeout: 120_000,
  use: { ...base.use, baseURL: `http://127.0.0.1:${webPort}` },
  webServer: {
    command: "node scripts/dev.mjs --test",
    url: `http://127.0.0.1:${webPort}`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { ACCOUNTABLE_DB: dbPath, ACCOUNTABLE_API_PORT: apiPort, ACCOUNTABLE_WEB_PORT: webPort },
  },
});
