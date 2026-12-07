import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { InstanceTabs } from "../../../../src/boards/studio/InstanceTabs";

it("shows a tab per instance, marks the one being edited, and acts on it", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const onAction = vi.fn();
  await act(async () => {
    root.render(
      <InstanceTabs
        count={3}
        editing={2}
        label="Instances"
        max={6}
        onAction={onAction}
      />
    );
    await Promise.resolve();
  });
  const tabs = [...host.querySelectorAll('[role="tab"]')];
  expect(tabs.map((t) => t.textContent)).toEqual(["1", "2", "3"]);
  expect(tabs[1]?.getAttribute("aria-selected")).toBe("true");
  await page.getByRole("tab", { name: "3" }).click();
  await page.getByRole("button", { name: "Duplicate instance 2" }).click();
  await page.getByRole("button", { name: "Remove instance 2" }).click();
  await page.getByRole("button", { name: "Add an instance" }).click();
  expect(onAction.mock.calls.map(([a]) => a)).toEqual([
    "select:3",
    "duplicate:2",
    "remove:2",
    "add",
  ]);
  act(() => root.unmount());
  host.remove();
});
