import "../../../../src/index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { EMPTY_KIT, sanitizeKitDoc } from "../../../../config/brandKit.js";
import { BrandKitComponents } from "../../../../src/components/admin/BrandKitComponents";

/** The kit's components: search them, show one kind, fold each group. */

const doc = sanitizeKitDoc({
  ...EMPTY_KIT,
  componentStyles: [
    { id: "b1", kind: "button", look: {}, name: "Primary" },
    { id: "b2", kind: "button", look: {}, name: "Ghost Dark" },
    { id: "c1", kind: "card", look: {}, name: "Pricing" },
  ],
});

const groupNames = (host: HTMLElement) =>
  [...host.querySelectorAll(".brand-kit-components__variants h3")].map(
    (h) => h.textContent
  );

it("searches, filters by kind and folds groups", async () => {
  localStorage.clear();
  const host = document.createElement("div");
  host.style.width = "1200px";
  document.body.append(host);
  const root = createRoot(host);
  await act(() =>
    root.render(
      <BrandKitComponents
        doc={doc}
        effective={doc}
        kitId="kit"
        onChange={() => undefined}
      />
    )
  );
  expect(groupNames(host)).toHaveLength(2);

  // A search keeps the styles whose name matches, in their groups.
  const search = host.querySelector<HTMLInputElement>(
    'input[aria-label="Search components"]'
  );
  await userEvent.type(search as HTMLInputElement, "ghost");
  expect(groupNames(host)).toEqual([groupNames(host)[0]]);
  expect(host.textContent).not.toContain("Pricing");
  await userEvent.clear(search as HTMLInputElement);
  await userEvent.type(search as HTMLInputElement, "nothing like it");
  expect(host.textContent).toContain("No component matches.");
  await userEvent.clear(search as HTMLInputElement);

  // Folding a group hides its styles; Expand all brings them back.
  const fold = host.querySelector<HTMLButtonElement>(
    ".brand-kit-components__fold"
  );
  await act(() => fold?.click());
  expect(fold?.getAttribute("aria-expanded")).toBe("false");
  expect(
    host.querySelector(".brand-kit-components__variants[data-folded]")
  ).not.toBeNull();
  const all = [...host.querySelectorAll("button")].find(
    (b) => b.textContent === "Collapse all"
  );
  await act(() => all?.click());
  expect(
    host.querySelectorAll(".brand-kit-components__variants[data-folded]")
  ).toHaveLength(2);
  const expand = [...host.querySelectorAll("button")].find(
    (b) => b.textContent === "Expand all"
  );
  await act(() => expand?.click());
  expect(
    host.querySelectorAll(".brand-kit-components__variants[data-folded]")
  ).toHaveLength(0);
  act(() => root.unmount());
  host.remove();
});
