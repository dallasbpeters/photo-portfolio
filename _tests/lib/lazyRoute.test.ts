import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadChunk } from "../../lib/lazyRoute";
import posthog from "../../lib/posthog";

vi.mock("../../lib/posthog", () => ({
  default: { capture: vi.fn() },
}));

const RELOAD_KEY = "chunk-reload-at";
const missingChunk = () =>
  new TypeError("Failed to fetch dynamically imported module");

/** Lets a never-settling `loadChunk` run up to the point it reloads. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("loadChunk", () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.mocked(posthog.capture).mockClear();
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it("returns the module when the first attempt works", async () => {
    const reload = vi.fn();
    await expect(loadChunk(async () => "module", reload)).resolves.toBe(
      "module"
    );
    expect(reload).not.toHaveBeenCalled();
    expect(posthog.capture).not.toHaveBeenCalled();
  });

  it("retries once before reloading", async () => {
    const reload = vi.fn();
    const load = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(missingChunk())
      .mockResolvedValueOnce("module");
    await expect(loadChunk(load, reload)).resolves.toBe("module");
    expect(load).toHaveBeenCalledTimes(2);
    expect(reload).not.toHaveBeenCalled();
  });

  it("reloads when the retry fails too, and marks the reload", async () => {
    const reload = vi.fn();
    const load = vi
      .fn<() => Promise<string>>()
      .mockRejectedValue(missingChunk());
    void loadChunk(load, reload);
    await settle();
    expect(load).toHaveBeenCalledTimes(2);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem(RELOAD_KEY)).not.toBeNull();
  });

  it("throws instead of reloading again right after a reload", async () => {
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
    const reload = vi.fn();
    const error = missingChunk();
    await expect(loadChunk(() => Promise.reject(error), reload)).rejects.toBe(
      error
    );
    expect(reload).not.toHaveBeenCalled();
  });

  it("reloads again once an earlier reload is long past", async () => {
    sessionStorage.setItem(RELOAD_KEY, String(Date.now() - 60_000));
    const reload = vi.fn();
    void loadChunk(() => Promise.reject(missingChunk()), reload);
    await settle();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("records the recovery and clears the mark once a load works", async () => {
    sessionStorage.setItem(RELOAD_KEY, String(Date.now() - 500));
    await loadChunk(async () => "module", vi.fn());
    expect(sessionStorage.getItem(RELOAD_KEY)).toBeNull();
    expect(posthog.capture).toHaveBeenCalledWith(
      "stale_chunk_reloaded",
      expect.objectContaining({ recovery_ms: expect.any(Number) })
    );
  });
});

describe("isStaleChunkError", () => {
  it("knows the errors Next and Turbopack throw for a chunk from an older build", async () => {
    const { isStaleChunkError } = await import("../../lib/lazyRoute");
    const named = new Error("Loading chunk 812 failed.");
    named.name = "ChunkLoadError";
    expect(isStaleChunkError(named)).toBe(true);
    expect(
      isStaleChunkError(
        new Error("Failed to load chunk /_next/static/chunks/0a1b.js")
      )
    ).toBe(true);
    expect(isStaleChunkError(new Error("Cannot read properties of null"))).toBe(
      false
    );
  });
});
