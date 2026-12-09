// `npm test`: runs every suite, even after one fails, then prints a summary.
// Exits with 1 if any suite failed, so CI and scripts see the failure.
import { spawnSync } from "node:child_process";

const suites = [
  ["Backend unit and API tests (pytest)", "npm run test:backend"],
  ["Frontend unit tests (Vitest)", "npm run test:frontend"],
  ["End-to-end tests (Playwright, Chrome)", "npm run test:e2e"],
  ["Performance test (Playwright, 3,000 records)", "npm run test:perf"],
];

const results = [];
for (const [name, command] of suites) {
  console.log(`\n=== ${name} ===\n`);
  const t0 = Date.now();
  const { status, error } = spawnSync(command, { stdio: "inherit", shell: true });
  const ok = status === 0 && !error;
  results.push({ name, ok, seconds: ((Date.now() - t0) / 1000).toFixed(1) });
}

console.log("\n=== Summary ===");
for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name} (${r.seconds} s)`);
const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `\n${failed} of ${results.length} suites failed.` : `\nAll ${results.length} suites passed.`);
process.exit(failed ? 1 : 0);
