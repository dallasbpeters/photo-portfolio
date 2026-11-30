import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { EMPTY_KIT } from "../../../../../config/brandKit";
import { BrandImagePick } from "../../../../../src/boards/creative/components/BrandImagePick";

const SVG = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'/%3E";
const PHOTO = "data:image/png;base64,iVBORw0KGgo=";

it("offers the brand's logos, SVGs included, and its images", () => {
  const onChange = vi.fn<(url: string) => void>();
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const doc = {
    ...EMPTY_KIT,
    logos: [{ clearSpace: 0, label: "Mark", minWidth: 0, rules: "", url: SVG }],
    onBrand: [PHOTO, SVG],
  };
  act(() =>
    root.render(
      <BrandImagePick
        doc={doc}
        label="Picture"
        onChange={onChange}
        value={PHOTO}
      />
    )
  );
  act(() =>
    (host.querySelector(".image-pick__current") as HTMLButtonElement).click()
  );
  const tiles = [...host.querySelectorAll(".image-pick__tile")];
  // The SVG logo once, not again among the images.
  expect(tiles).toHaveLength(2);
  expect(tiles[1]?.getAttribute("aria-pressed")).toBe("true");
  act(() => (host.querySelector('[aria-label="Mark"]') as HTMLElement).click());
  expect(onChange).toHaveBeenCalledWith(SVG);
  act(() => root.unmount());
  host.remove();
});
