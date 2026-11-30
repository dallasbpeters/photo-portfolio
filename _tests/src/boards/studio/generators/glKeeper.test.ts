import { describe, expect, it, vi } from "vitest";
import {
  glKeeper,
  REDRAW_EVENT,
} from "../../../../../src/boards/studio/generators/glKeeper";

const fake = () => {
  let lost = false;
  return {
    gl: { isContextLost: () => lost } as unknown as WebGLRenderingContext,
    lose: () => {
      lost = true;
    },
  };
};

describe("glKeeper", () => {
  it("makes a lost context again at most once a second, then asks for a redraw", async () => {
    vi.useFakeTimers();
    const made: ReturnType<typeof fake>[] = [];
    const ready = glKeeper(() => {
      const f = fake();
      made.push(f);
      return f;
    });
    const redraws = vi.fn();
    window.addEventListener(REDRAW_EVENT, redraws);
    try {
      expect(ready()).toBe(made[0]);
      made[0]?.lose();
      // The first loss is made good at once.
      expect(ready()).toBe(made[1]);
      made[1]?.lose();
      // A frame-by-frame rush while lost again makes nothing new.
      for (let i = 0; i < 60; i += 1) {
        expect(ready()).toBeNull();
      }
      expect(made).toHaveLength(2);
      await vi.advanceTimersByTimeAsync(1100);
      expect(redraws).toHaveBeenCalled();
      expect(ready()).toBe(made[2]);
      expect(made).toHaveLength(3);
    } finally {
      window.removeEventListener(REDRAW_EVENT, redraws);
      vi.useRealTimers();
    }
  });
});
