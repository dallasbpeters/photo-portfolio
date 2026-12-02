import { act } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
  cleanup,
  host,
  kit,
  latest,
  mount,
} from "../../../../src/boards/pages/pageCanvasTestHarness";

vi.mock("../../../../src/boards/brand/ActiveBrand", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../../../../src/boards/brand/ActiveBrand")
  >()),
  useActiveBrand: () => ({ kit, kits: [kit] }),
}));

afterEach(cleanup);

// A 1×1 picture, so the test needs no network.
const PIXEL =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==";

it("places an image, then fills it with a picture that covers its box", async () => {
  await page.viewport(1440, 900);
  await mount();
  await act(() =>
    page.getByRole("button", { exact: true, name: "Insert Image" }).click()
  );
  const [image] = latest?.concept.elements ?? [];
  expect(image?.kind).toBe("image");
  // An empty frame until a picture is chosen.
  expect(
    host.querySelector(".page-design__sheet .concept-image--empty")
  ).not.toBeNull();

  const address = page.getByRole("textbox", { name: "Image address" });
  await userEvent.fill(address, "https://x.test/dunes.jpg");
  await act(() => (address.element() as HTMLInputElement).blur());
  expect(latest?.concept.elements[0]?.imageUrl).toBe(
    "https://x.test/dunes.jpg"
  );
  const img = host.querySelector<HTMLImageElement>(
    ".page-design__sheet img.concept-image"
  );
  expect(img?.getAttribute("src")).toBe("https://x.test/dunes.jpg");
  expect(img?.style.objectFit).toBe("cover");

  // It fills the layer it sits in.
  const layer = host.querySelector(
    `.page-design__sheet [data-page-layer="${image?.id}"]`
  );
  const a = img?.getBoundingClientRect();
  const b = layer?.getBoundingClientRect();
  expect(Math.round(a?.width ?? 0)).toBe(Math.round(b?.width ?? -1));
  expect(Math.round(a?.height ?? 0)).toBe(Math.round(b?.height ?? -1));
});

it("names a picture for screen readers and fits it inside", async () => {
  await page.viewport(1440, 900);
  await mount();
  await act(() =>
    page.getByRole("button", { exact: true, name: "Insert Image" }).click()
  );
  const address = page.getByRole("textbox", { name: "Image address" });
  await userEvent.fill(address, PIXEL);
  await act(() => (address.element() as HTMLInputElement).blur());
  // A data address isn't a web address, so it is not kept.
  expect(latest?.concept.elements[0]?.imageUrl).toBeUndefined();
  // An address pasted without its scheme is a web address, as in a browser.
  await userEvent.fill(address, "x.test/sea.jpg");
  await act(() => (address.element() as HTMLInputElement).blur());
  expect(latest?.concept.elements[0]?.imageUrl).toBe("https://x.test/sea.jpg");

  await userEvent.fill(address, "https://x.test/dunes.jpg");
  await act(() => (address.element() as HTMLInputElement).blur());
  await userEvent.fill(
    page.getByRole("textbox", { name: "Alt text" }),
    "Dunes at dusk"
  );
  await act(() => page.getByRole("combobox", { name: "Image fit" }).click());
  await act(() => page.getByRole("option", { name: "Fit inside" }).click());
  expect(latest?.concept.elements[0]).toMatchObject({
    imageAlt: "Dunes at dusk",
    imageFit: "contain",
  });
  const img = host.querySelector<HTMLImageElement>(
    ".page-design__sheet img.concept-image"
  );
  expect(img?.alt).toBe("Dunes at dusk");
  expect(img?.style.objectFit).toBe("contain");
});
