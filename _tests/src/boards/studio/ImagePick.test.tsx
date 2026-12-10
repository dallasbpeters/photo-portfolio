import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

/**
 * The picker's Brand kit source shows the kit's images (its on-brand
 * pictures), not only its logos: the Social Layouts panel showed none of a
 * kit's photos.
 */
vi.mock("../../../../src/boards/brand/ActiveBrand", () => ({
  useActiveBrand: () => ({
    kit: {
      doc: { onBrand: ["https://x.test/lab.jpg"] },
      id: "k1",
      name: "Lab",
      resolvedDoc: {
        libraryCollectionId: null,
        logos: [{ label: "Logo on light", url: "https://x.test/logo.svg" }],
        onBrand: ["https://x.test/lab.jpg", "https://x.test/team.jpg"],
      },
    },
  }),
}));
vi.mock("../../../../src/boards/brand/kitSvgs", () => ({
  useKitSvgs: () => [],
}));

const { ImagePick } = await import("../../../../src/boards/studio/ImagePick");

it("shows the kit's images, then its logos, under Brand kit", () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(<ImagePick label="Photo" onPick={() => undefined} />));
  const source = [...host.querySelectorAll("button")].find(
    (b) => b.textContent === "Brand kit"
  ) as HTMLButtonElement;
  expect(source).toBeTruthy();
  act(() => source.click());
  const shown = [...host.querySelectorAll("img")].map((i) =>
    i.getAttribute("src")
  );
  expect(shown).toEqual(
    expect.arrayContaining([
      "https://x.test/lab.jpg",
      "https://x.test/team.jpg",
      "https://x.test/logo.svg",
    ])
  );
  expect(shown.indexOf("https://x.test/lab.jpg")).toBeLessThan(
    shown.indexOf("https://x.test/logo.svg")
  );
  // The kit's own image can be removed from here; its logos can't (they
  // change in the kit), nor an image the kit only inherits.
  const removable = [
    ...host.querySelectorAll(
      '[aria-label="Remove this picture from the brand kit"]'
    ),
  ].map((b) => b.parentElement?.querySelector("img")?.getAttribute("src"));
  expect(removable).toEqual(["https://x.test/lab.jpg"]);
  act(() => root.unmount());
  host.remove();
});
