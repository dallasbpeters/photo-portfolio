import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { cleanConcept } from "../../../../config/reviewConcept.js";
import { ReviewConceptPreview } from "../../../../src/components/review/ReviewConceptPreview";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const sidePanel = (side: "left" | "right") => ({
  id: `panel-${side}`,
  kind: "panel",
  panelToggleSide: side,
  slots: {
    body: { elements: [{ kind: "text", text: "Key findings" }] },
    hide: { elements: [{ id: `hide-${side}`, kind: "button", text: "‹" }] },
  },
  text: "Workspace",
});

it.each(["left", "right"] as const)(
  "centres an open side panel's %s hide button on its inside edge",
  (side) => {
    const host = document.createElement("div");
    host.style.width = "480px";
    document.body.append(host);
    act(() =>
      createRoot(host).render(
        <ReviewConceptPreview
          concept={cleanConcept({ elements: [sidePanel(side)] })}
        />
      )
    );
    const panel = host.querySelector(".concept-panel") as HTMLElement;
    const hide = panel.querySelector(".concept-panel__hide") as HTMLElement;
    const surface = panel.querySelector(
      ".concept-panel__surface"
    ) as HTMLElement;
    const button = hide.getBoundingClientRect();
    const box = surface.getBoundingClientRect();
    const edge = side === "right" ? box.right : box.left;
    expect(Math.abs(button.left + button.width / 2 - edge)).toBeLessThan(1);
    host.remove();
  }
);
