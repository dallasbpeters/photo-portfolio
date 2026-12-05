import "../../../../src/index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { cleanPageSections } from "../../../../config/pageSections.js";
import { PageSectionsView } from "../../../../src/boards/pages/PageSectionsView";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

it("draws the Sky's own fill under its clouds, the gradient stepping aside", () => {
  const sections = cleanPageSections([
    {
      anchor: "sky",
      fill: { angle: 180, colors: ["#ff0000", "#0000ff"], kind: "linear" },
      id: "k",
      placement: "sky",
      sky: {},
    },
  ]);
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(<PageSectionsView sections={sections} />));
  const paint = host.querySelector(".site-sky__paint") as HTMLElement;
  expect(getComputedStyle(paint).backgroundImage).toContain("linear-gradient");
  const sky = host.querySelector<HTMLElement>(".site-sky");
  expect(JSON.parse(sky?.dataset.sky ?? "{}").ownGround).toBe(true);
  act(() => root.unmount());
  host.remove();
});

it("keeps its painted gradient when the Sky has no fill or picture", () => {
  const sections = cleanPageSections([
    { anchor: "sky", id: "k", placement: "sky", sky: {} },
  ]);
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(<PageSectionsView sections={sections} />));
  const sky = host.querySelector<HTMLElement>(".site-sky");
  expect(JSON.parse(sky?.dataset.sky ?? "{}").ownGround).toBeUndefined();
  act(() => root.unmount());
  host.remove();
});
