import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it } from "vitest";
import { StudioImagePick } from "../../../../src/boards/studio/StudioImagePick";

const roots: Root[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) {
    act(() => root.unmount());
  }
  document.body.replaceChildren();
});

it("offers the extras first, opens the first, and swaps on a click", () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  roots.push(root);
  act(() =>
    root.render(
      <StudioImagePick
        extras={[
          { id: "a", name: "Product shot", view: <p>Recipe A</p> },
          { id: "b", name: "Portrait", view: <p>Recipe B</p> },
        ]}
        only={[]}
        onPick={() => undefined}
      />
    )
  );
  const buttons = [...host.querySelectorAll("button")];
  expect(buttons.map((b) => b.textContent)).toEqual([
    "Product shot",
    "Portrait",
  ]);
  expect(host.textContent).toContain("Recipe A");
  act(() => buttons[1]?.click());
  expect(host.textContent).toContain("Recipe B");
  expect(host.textContent).not.toContain("Recipe A");
});
