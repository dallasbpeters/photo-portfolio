import { spawnSync } from "node:child_process";

const args = process.argv.slice(2);
// A single Chromium process dies after several hundred files. Keep CI's
// explicit shard and targeted runs intact, and give the full run two fresh
// browser processes.
const runs = args.length > 0 ? [args] : [["--shard=1/2"], ["--shard=2/2"]];

for (const runArgs of runs) {
  const result = spawnSync("pnpm", ["exec", "vitest", "run", ...runArgs], {
    stdio: "inherit",
  });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}
