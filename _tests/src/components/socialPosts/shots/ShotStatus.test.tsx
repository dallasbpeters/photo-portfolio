import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it } from "vitest";
import { ShotStatus } from "../../../../../src/components/socialPosts/shots/ShotStatus";

/** A shot's progress in words with its time, and its failure, on the shot. */

let root: Root | null = null;
let host: HTMLElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
});

const show = (node: React.ReactNode) => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root?.render(node));
  return host.textContent ?? "";
};

it("says the step, the place in line and the time taken", () => {
  const text = show(
    <ShotStatus
      error={undefined}
      progress={{ queue: 2, startedAt: Date.now() - 65_000, step: "queued" }}
    />
  );
  expect(text).toContain("Waiting in the model's queue, 3rd in line");
  expect(text).toContain("1:05");
});

it("keeps the failure on the shot", () => {
  const text = show(
    <ShotStatus error="Kling needs a prompt." progress={undefined} />
  );
  expect(text).toBe("Kling needs a prompt.");
  expect(host?.querySelector('[role="alert"]')).not.toBeNull();
});
