import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { MotionSection } from "../../../../src/components/brandGuide/GuideMotion";

it("plays each motion in a frame of its own height, named under it", () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <MotionSection
        motion={[
          {
            height: 480,
            id: "folder",
            label: "Folder story",
            note: "From mess to manuscript.",
            url: "about:blank#folder",
          },
        ]}
      />
    )
  );
  const frame = host.querySelector("iframe");
  expect(frame?.getAttribute("src")).toBe("about:blank#folder");
  expect(frame?.title).toBe("Folder story");
  expect(frame?.getBoundingClientRect().height).toBe(480);
  expect(host.querySelector("figcaption")?.textContent).toContain(
    "From mess to manuscript."
  );
  act(() => root.unmount());
  host.remove();
});
