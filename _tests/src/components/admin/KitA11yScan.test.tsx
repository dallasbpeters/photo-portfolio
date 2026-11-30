import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { type BrandKitDoc, EMPTY_KIT } from "../../../../config/brandKit.js";
import type { ConceptStyle } from "../../../../config/conceptStyle.js";
import { contrastRatio } from "../../../../config/theme.js";
import { KitA11yScan } from "../../../../src/components/admin/KitA11yScan";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = false; // the scan updates as it goes, out of act

// The Pretex[t] kit's Info badge: off-white on a mid blue, 3.25 : 1.
const badge: ConceptStyle = {
  id: "badge-info",
  kind: "badge",
  look: {
    background: "var(--kit-info, #2b90d8)",
    color: "var(--kit-paper, #faf8f5)",
    fontSize: 12,
    fontWeight: 500,
  },
  name: "Info",
};

const start: BrandKitDoc = {
  ...EMPTY_KIT,
  componentStyles: [badge],
  palette: [
    { id: "info", name: "Info", role: "accent", value: "#2b90d8" },
    { id: "paper", name: "Paper", role: "background", value: "#faf8f5" },
  ],
};

const SCAN_COMPONENTS = /Scan components/;
const FIX_ALL = /Fix all/;
const HEX_COLOR = /#[\da-f]{6}/i;

let current: BrandKitDoc = start;

function Harness() {
  const [doc, setDoc] = useState<BrandKitDoc>(start);
  current = doc;
  return <KitA11yScan doc={doc} effective={doc} setDoc={setDoc} />;
}

const button = (host: HTMLElement, name: RegExp) =>
  [...host.querySelectorAll("button")].find((b) =>
    name.test(b.textContent ?? "")
  ) as HTMLButtonElement;

it("scans a component, fixes its contrast and scans it again", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  act(() => createRoot(host).render(<Harness />));

  await userEvent.click(button(host, SCAN_COMPONENTS));
  await vi.waitFor(
    () => expect(host.textContent).toContain("0 of 1 components pass."),
    { timeout: 10_000 }
  );
  expect(host.textContent).toContain("color contrast");

  await userEvent.click(button(host, FIX_ALL));
  await vi.waitFor(
    () => expect(host.textContent).toContain("1 of 1 components pass."),
    { timeout: 10_000 }
  );
  const { background, color } = current.componentStyles[0].look;
  const hexOf = (paint = "") => paint.match(HEX_COLOR)?.[0] ?? "";
  expect(contrastRatio(hexOf(color), hexOf(background))).toBeGreaterThanOrEqual(
    4.5
  );
  expect(document.querySelector("iframe")).toBeNull();
});
