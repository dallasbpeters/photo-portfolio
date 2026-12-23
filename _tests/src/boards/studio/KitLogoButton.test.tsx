import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

/** A saved logo is named by its font and colors. */
const CLOUDS_LABEL = /^DM Sans · #00AB8C\b.*, clouds$/;

const uploaded: string[] = [];
const saved: { label: string; url: string }[][] = [];

vi.mock("../../../../src/services/portfolioService", async (real) => ({
  ...(await real()),
  portfolioService: {
    uploadImageFile: async (file: File) => {
      uploaded.push(await file.text());
      return { url: "https://x.test/clouds.svg" };
    },
  },
}));
vi.mock("../../../../src/services/brandKitService", () => ({
  brandKitsApi: {
    get: () => Promise.resolve({ doc: { logos: [] } }),
    save: (_id: string, doc: { logos: { label: string; url: string }[] }) => {
      saved.push(doc.logos);
      return Promise.resolve({});
    },
    siteLogo: () => Promise.resolve("https://x.test/still.svg"),
  },
}));
vi.mock("../../../../src/boards/brand/ActiveBrand", () => ({
  useActiveBrand: () => ({ kit: { id: "k", name: "viaskai" } }),
}));
vi.mock("../../../../src/hooks/useBrandKits", () => ({
  useBrandKits: () => ({ refresh: () => Promise.resolve() }),
}));

const { LogoTypeSaves } = await import(
  "../../../../src/boards/studio/KitLogoButton"
);
const { logoTypeTool } = await import(
  "../../../../src/boards/studio/generators/logoType"
);
const { fontReady } = await import(
  "../../../../src/boards/studio/generators/vectorType"
);
const { defaultsOf } = await import("../../../../src/boards/studio/tools");

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

it("saves the animated logo, clouds and all, from its own button", async () => {
  await Promise.all([fontReady("DM Sans", 600), fontReady("DM Sans", 400)]);
  // The Clouds switch is off: the cloud button saves clouds anyway.
  const values = { ...defaultsOf(logoTypeTool.params), clouds: false };
  const ctx = { height: 300, image: null, palette: ["#00ab8c"], width: 900 };
  logoTypeTool.render({ ...values, clouds: true }, ctx);
  await import("../../../../scripts/viaskai-logo/clouds.mjs");
  await new Promise((done) => setTimeout(done, 50));
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(<LogoTypeSaves ctx={ctx} values={values} />));
  await act(async () => {
    host
      .querySelector<HTMLButtonElement>('[aria-label="Save the animated logo"]')
      ?.click();
    await new Promise((done) => setTimeout(done, 50));
  });
  // The save reads the drawing and uploads it; on a slow machine that takes
  // longer than the pause above.
  await vi.waitFor(() => expect(saved.length).toBeGreaterThan(0), {
    timeout: 5000,
  });
  expect(uploaded[0]).toContain("data-viaskai-reveal");
  expect(uploaded[0]).toContain("<style");
  expect(saved[0]?.[0]).toMatchObject({
    // Named by its font and colors (see "Name saved logo type by font and color").
    label: expect.stringMatching(CLOUDS_LABEL),
    url: "https://x.test/clouds.svg",
  });
  act(() => root.unmount());
  host.remove();
});
