// Starts the backend and the frontend together (R-GEN-1).
// Plain Node so it works the same on Mac, Linux and Windows.
import concurrently from "concurrently";

const apiPort = process.env.ACCOUNTABLE_API_PORT ?? "8000";
const webPort = process.env.ACCOUNTABLE_WEB_PORT ?? "5173";
// --test: used by the e2e tests, which run their own copy next to any `npm run dev`.
const testMode = process.argv.includes("--test");
const reload = testMode ? "" : " --reload --reload-dir backend";
const viteExtra = testMode ? " --bypass-lock" : "";

if (!testMode) console.log(`\n  Accountable is starting. Open http://localhost:${webPort} in your browser.\n`);

const { result } = concurrently(
  [
    {
      name: "api",
      command: `uv run uvicorn backend.app.main:app --host 127.0.0.1 --port ${apiPort}${reload}`,
      prefixColor: "cyan",
    },
    {
      name: "web",
      command: `npm --workspace frontend run dev -- --host 127.0.0.1${viteExtra}`,
      prefixColor: "green",
    },
  ],
  { killOthersOn: ["failure", "success"], env: { ...process.env, ACCOUNTABLE_API_PORT: apiPort, ACCOUNTABLE_WEB_PORT: webPort } },
);

result.then(
  () => process.exit(0),
  () => process.exit(1),
);
