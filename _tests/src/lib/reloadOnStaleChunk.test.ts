import { describe, expect, it, vi } from "vitest";
import { handleStaleChunk } from "../../../src/lib/reloadOnStaleChunk";

const memoryStorage = () => {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      data.set(k, v);
    },
  };
};

const preloadError = () => new Event("vite:preloadError", { cancelable: true });

describe("handleStaleChunk", () => {
  it("reloads and swallows the error the first time", () => {
    const reload = vi.fn();
    const event = preloadError();
    const handled = handleStaleChunk(event, {
      now: () => 100_000,
      reload,
      storage: memoryStorage(),
    });
    expect(handled).toBe(true);
    expect(reload).toHaveBeenCalledOnce();
    expect(event.defaultPrevented).toBe(true);
  });

  it("lets the error through when it already reloaded moments ago", () => {
    const storage = memoryStorage();
    const reload = vi.fn();
    handleStaleChunk(preloadError(), { now: () => 100_000, reload, storage });
    const again = preloadError();
    const handled = handleStaleChunk(again, {
      now: () => 103_000,
      reload,
      storage,
    });
    expect(handled).toBe(false);
    expect(reload).toHaveBeenCalledOnce();
    expect(again.defaultPrevented).toBe(false);
  });

  it("reloads again after the window, for the next deploy", () => {
    const storage = memoryStorage();
    const reload = vi.fn();
    handleStaleChunk(preloadError(), { now: () => 100_000, reload, storage });
    handleStaleChunk(preloadError(), { now: () => 200_000, reload, storage });
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it("still reloads once when storage is unavailable", () => {
    const reload = vi.fn();
    const handled = handleStaleChunk(preloadError(), {
      now: () => 100_000,
      reload,
      storage: undefined,
    });
    expect(handled).toBe(true);
    expect(reload).toHaveBeenCalledOnce();
  });
});
