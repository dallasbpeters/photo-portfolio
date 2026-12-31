import { describe, expect, it, vi } from "vitest";
import {
  type RivePlayer,
  setRiveColor,
  stateMachineOf,
} from "../../lib/riveRuntime";

const contents = {
  artboards: [
    { name: "intro/Hero", stateMachines: [{ name: "State Machine 1" }] },
    {
      name: "projects/Hero",
      stateMachines: [{ name: "Other" }, { name: "Main" }],
    },
    { name: "still/Hero" },
  ],
};

describe("the Rive player", () => {
  it("runs the state machine asked for, then Main, then the first", () => {
    expect(stateMachineOf(contents, "projects/Hero", "Other")).toBe("Other");
    expect(stateMachineOf(contents, "projects/Hero")).toBe("Main");
    expect(stateMachineOf(contents, "intro/Hero")).toBe("State Machine 1");
    expect(stateMachineOf(contents, "still/Hero")).toBe("");
  });

  it("says when the file has no such artboard", () => {
    expect(stateMachineOf(contents, "gone/Hero")).toBeNull();
    expect(stateMachineOf(undefined, "intro/Hero")).toBeNull();
  });

  it("writes a color where the file has it, and skips where it doesn't", () => {
    const rgba = vi.fn();
    const player = {
      viewModelInstance: {
        color: (path: string) => {
          if (path.startsWith("theme/")) {
            throw new Error("no such property");
          }
          return path === "featureColor" ? { rgba } : null;
        },
      },
    } as unknown as RivePlayer;
    setRiveColor(player, ["featureColor", "glowColor"], "#00ab8c");
    expect(rgba.mock.calls).toEqual([[0, 171, 140, 255]]);
  });
});
