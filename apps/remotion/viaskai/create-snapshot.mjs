import { execSync } from "node:child_process";
import { addBundleToSandbox, createSandbox } from "@remotion/vercel";
import { put } from "@vercel/blob";

const getSnapshotBlobKey = () =>
  `snapshot-cache/${process.env.VERCEL_DEPLOYMENT_ID ?? "local"}.json`;

const sandbox = await createSandbox({
  onProgress: ({ progress, message }) => {
    const pct = Math.round(progress * 100);
    console.log(`[create-snapshot] ${message} (${pct}%)`);
  },
});

console.log("[create-snapshot] Bundling Remotion project...");
try {
  execSync("node_modules/.bin/remotion bundle --out-dir ./.remotion", {
    cwd: process.cwd(),
    stdio: "inherit",
  });
} catch (error) {
  const stderr = error.stderr?.toString() ?? "";
  throw new Error(`Remotion bundle failed: ${stderr}`);
}

console.log("[create-snapshot] Adding Remotion bundle to sandbox...");
// addBundleToSandbox creates nested directories one at a time. The Vercel
// sandbox API does not create missing parents, so establish its bundle root.
await sandbox.mkDir("remotion-bundle");
await addBundleToSandbox({ bundleDir: ".remotion", sandbox });

console.log("[create-snapshot] Taking snapshot...");
const snapshot = await sandbox.snapshot({ expiration: 0 });
const { snapshotId } = snapshot;

await put(getSnapshotBlobKey(), JSON.stringify({ snapshotId }), {
  access: "private",
  addRandomSuffix: false,
  contentType: "application/json",
});

console.log(`[create-snapshot] Snapshot saved: ${snapshotId} (never expires)`);
