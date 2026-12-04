import "../../../src/index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { createConcept } from "../../../config/conceptDefaults.js";
import type { PageDesign } from "../../../config/pageDesign.js";
import { PageDesignView } from "../../../src/boards/pages/PageDesignView";
import { renderSitePage } from "../../../src/sites/renderSitePage";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

// A short page whose hero holds a long page of terms, as the Terms page does.
const page: PageDesign = {
  boxes: {},
  concept: { ...createConcept(), background: "#334155", elements: [] },
  height: 400,
  kitId: null,
  sections: [
    {
      anchor: "terms",
      body: "By using this website you agree to these terms. ".repeat(60),
      eyebrow: "",
      heading: "Terms",
      href: "",
      id: "hero",
      linkLabel: "",
      placement: "hero",
    },
  ],
  version: 1,
  width: 900,
};

const fitsInside = (inner: Element, outer: Element) =>
  inner.getBoundingClientRect().bottom <=
  outer.getBoundingClientRect().bottom + 1;

it("grows the page in the builder and preview until the hero's words fit", async () => {
  const host = document.createElement("div");
  host.style.width = "900px";
  document.body.append(host);
  const root = createRoot(host);
  await act(() => root.render(<PageDesignView page={page} stepIndex={0} />));
  await act(() => new Promise((done) => setTimeout(done, 100)));
  const viewport = host.querySelector(".page-design__viewport") as Element;
  const copy = host.querySelector(".site-section--hero .site-section__copy");
  expect(viewport.getBoundingClientRect().height).toBeGreaterThan(400);
  expect(fitsInside(copy as Element, viewport)).toBe(true);
  await act(() => root.unmount());
  host.remove();
});

it("grows the published page until the hero's words fit", async () => {
  const html = await renderSitePage(
    {
      ...page,
      route: { description: "", home: false, slug: "terms", title: "Terms" },
    },
    { inlinePreview: true, pageHref: () => "#", siteName: "" }
  );
  const frame = document.createElement("iframe");
  // Wide enough for the desktop layout, the one an inline preview draws.
  frame.style.cssText = "width:1200px;height:600px";
  frame.srcdoc = html;
  document.body.append(frame);
  await new Promise((done) => frame.addEventListener("load", done));
  await new Promise((done) => setTimeout(done, 200));
  const doc = frame.contentDocument as Document;
  const viewport = doc.querySelector(
    ".site-layout--desktop .page-design__viewport"
  ) as Element;
  const copy = doc.querySelector(".site-section--hero .site-section__copy");
  expect(copy).not.toBeNull();
  expect(fitsInside(copy as Element, viewport)).toBe(true);
  frame.remove();
});
