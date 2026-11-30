import "../../../../src/index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { Tooltip } from "../../../../src/components/ui/tooltip";

it("opens at once on hover, above a board panel", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      // A board panel sits at --z-board-panel; the tooltip must not hide under it.
      <div
        style={{
          padding: 40,
          position: "relative",
          zIndex: "var(--z-board-panel)" as unknown as number,
        }}
      >
        <Tooltip content="Add Note" side="right">
          <button type="button">N</button>
        </Tooltip>
      </div>
    )
  );
  await userEvent.hover(host.querySelector("button") as HTMLElement);
  await new Promise((done) => setTimeout(done, 150));
  const tip = document.querySelector(".ui-tooltip") as HTMLElement;
  expect(tip?.textContent).toBe("Add Note");
  const box = tip.getBoundingClientRect();
  const top = document.elementFromPoint(
    box.x + box.width / 2,
    box.y + box.height / 2
  );
  // Nothing drawn over it. (It takes no pointer, so the point reads through
  // to what is beneath only if something covers it: check the stacking.)
  // Above the board's panels, its wires and its menus.
  expect(
    Number(getComputedStyle(tip.parentElement as Element).zIndex)
  ).toBeGreaterThan(1100);
  expect(top === null || !host.contains(top)).toBe(true);
  act(() => root.unmount());
  host.remove();
});
