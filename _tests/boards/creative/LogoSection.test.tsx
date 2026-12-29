import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FixedBrand } from "../../../boards/brand/ActiveBrand";
import { LogoSection } from "../../../boards/creative/LogoSection";
import { EMPTY_KIT, type LogoEntry } from "../../../config/brandKit";
import type { BrandKit } from "../../../services/brandKitService";

const logo = (label: string, extra: Partial<LogoEntry> = {}): LogoEntry => ({
  clearSpace: 0.5,
  label,
  minWidth: 96,
  rules: "",
  url: `https://x/${label}.svg`,
  ...extra,
});

const kit = {
  id: "k1",
  name: "Acme",
  resolvedDoc: {
    ...EMPTY_KIT,
    logos: [
      logo("mark", { chosenFor: "light" }),
      logo("mark-white", { chosenFor: "dark" }),
      logo("alt"),
    ],
  },
} as unknown as BrandKit;

let root: Root | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
});

const show = () => {
  const onPlace = vi.fn();
  host = document.createElement("div");
  document.body.append(host);
  const made = createRoot(host);
  root = made;
  act(() =>
    made.render(
      <FixedBrand kit={kit}>
        <LogoSection onPlace={onPlace} />
      </FixedBrand>
    )
  );
  return onPlace;
};

const tile = (label: string) => {
  const img = host?.querySelector(`img[alt="${label}"]`);
  const button = img?.closest("button");
  if (!button) {
    throw new Error(`No ${label} tile`);
  }
  return button;
};

describe("the frame editor's Logos section", () => {
  it("shows every logo of the brand", () => {
    show();
    expect(host?.querySelectorAll(".logo-section__tile")).toHaveLength(3);
  });

  it("places the chosen logo linked and on Auto", () => {
    const onPlace = show();
    act(() => tile("mark-white").click());
    expect(onPlace).toHaveBeenCalledWith({
      config: { kitLogo: { auto: true, ground: "dark", kitId: "k1" } },
      imageUrl: "https://x/mark-white.svg",
      thumbUrl: "https://x/mark-white.svg",
    });
  });

  it("places another version as a plain picture", () => {
    const onPlace = show();
    act(() => tile("alt").click());
    expect(onPlace).toHaveBeenCalledWith({
      imageUrl: "https://x/alt.svg",
      thumbUrl: "https://x/alt.svg",
    });
  });
});
