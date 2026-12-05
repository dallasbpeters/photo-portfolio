import { mkdir, mkdtemp, readdir, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  clearStaleChromiumTmp,
  STALE_AFTER_MS,
} from "../../../api/_lib/chromiumTmp.js";

const age = async (path: string, ms: number) => {
  const when = new Date(Date.now() - ms);
  await utimes(path, when, when);
};

describe("clearStaleChromiumTmp", () => {
  it("removes old browser leftovers and keeps fresh ones and other files", async () => {
    const dir = await mkdtemp(join(tmpdir(), "chromium-tmp-test-"));
    const oldProfile = join(dir, "playwright_chromiumdev_profile-old");
    const liveProfile = join(dir, "playwright_chromiumdev_profile-live");
    const oldShm = join(dir, ".org.chromium.Chromium.abc123");
    const binary = join(dir, "chromium");
    await mkdir(oldProfile);
    await writeFile(join(oldProfile, "Cookies"), "x");
    await mkdir(liveProfile);
    await writeFile(oldShm, "x");
    await writeFile(binary, "x");
    await age(oldProfile, STALE_AFTER_MS + 60_000);
    await age(oldShm, STALE_AFTER_MS + 60_000);
    await age(binary, STALE_AFTER_MS + 60_000);

    expect(await clearStaleChromiumTmp(dir)).toBe(2);
    expect((await readdir(dir)).sort()).toEqual([
      "chromium",
      "playwright_chromiumdev_profile-live",
    ]);
  });

  it("returns 0 when the folder can't be read", async () => {
    expect(await clearStaleChromiumTmp("/no/such/folder")).toBe(0);
  });
});
