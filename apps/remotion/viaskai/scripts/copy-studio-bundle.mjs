import { cp, mkdir, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const appDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const bundleDirectory = resolve(appDirectory, "build/studio");
const publicDirectory = resolve(appDirectory, "public");
const studioDirectory = resolve(publicDirectory, "studio");

await mkdir(publicDirectory, { recursive: true });
await rm(studioDirectory, { force: true, recursive: true });
await cp(bundleDirectory, studioDirectory, { recursive: true });
