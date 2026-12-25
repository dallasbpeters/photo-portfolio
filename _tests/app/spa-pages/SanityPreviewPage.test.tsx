import "../../../index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { SanityPreviewPage } from "../../../app/spa-pages/SanityPreviewPage";
import {
  createConcept,
  createConceptElement,
} from "../../../config/conceptDefaults.js";
import type { PageDesign } from "../../../config/pageDesign.js";
import { MemoryRouter, Route, Routes } from "../../support/nextRouter";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  vi.restoreAllMocks();
});

it("plays a page with a whole-page Framer menu as the live site does, from a short address", async () => {
  const menu = {
    ...createConceptElement("framer"),
    framer: {
      name: "StageMenu",
      props: {},
      scope: "page" as const,
      url: "https://framer.com/m/StageMenu-CrlsA4.js@x",
    },
  };
  const page: PageDesign = {
    boxes: { [menu.id]: { height: 600, width: 900, x: 0, y: 0 } },
    concept: { ...createConcept(), elements: [menu] },
    height: 600,
    kitId: null,
    version: 1,
    width: 900,
  };
  const fetched = vi.spyOn(window, "fetch").mockImplementation(async () =>
    Response.json({
      doc: null,
      page,
      palette: [],
      source: { dataset: "production", projectId: "p" },
    })
  );
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(() =>
    root.render(
      <MemoryRouter initialEntries={["/sanity-preview/home-page?pass=x"]}>
        <Routes>
          <Route element={<SanityPreviewPage />} path="/sanity-preview/:slug" />
        </Routes>
      </MemoryRouter>
    )
  );
  await vi.waitFor(
    () => {
      expect(host.querySelector("iframe.page-design__playback")).not.toBeNull();
    },
    { timeout: 10_000 }
  );
  const [url] = fetched.mock.calls[0] ?? [];
  expect(String(url)).toContain("page=home-page");
  // Drawn once: the page is not rebuilt on every render.
  await act(() => new Promise((done) => setTimeout(done, 300)));
  expect(fetched).toHaveBeenCalledTimes(1);
  await act(() => root.unmount());
  host.remove();
});
