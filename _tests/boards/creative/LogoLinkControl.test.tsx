import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FixedBrand } from "../../../boards/brand/ActiveBrand";
import { LogoLinkControl } from "../../../boards/creative/LogoLinkControl";
import { BLANK_ITEM } from "../../../components/admin/boardEditor/placement";
import { EMPTY_KIT, type LogoEntry } from "../../../config/brandKit";
import type { BrandKit } from "../../../services/brandKitService";
import type { BoardItem } from "../../../types";

const listed = vi.hoisted(() => ({ kits: [] as unknown[] }));
vi.mock("../../../hooks/useBrandKits", () => ({
  useBrandKits: () => ({ kits: listed.kits }),
}));

const logo = (label: string, extra: Partial<LogoEntry> = {}): LogoEntry => ({
  clearSpace: 0.5,
  label,
  minWidth: 96,
  rules: "",
  url: `https://x/${label}.svg`,
  ...extra,
});

const logos = [
  logo("mark", { chosenFor: "light" }),
  logo("mark-white", { chosenFor: "dark" }),
  logo("alt"),
];
const kit = {
  id: "k1",
  name: "Acme",
  resolvedDoc: { ...EMPTY_KIT, logos },
} as unknown as BrandKit;

const picture = (
  imageUrl: string,
  config: Record<string, unknown> | null = null
): BoardItem =>
  ({
    ...BLANK_ITEM,
    config,
    height: 100,
    id: "p1",
    imageUrl,
    kind: "reference",
    thumbUrl: imageUrl,
    width: 100,
    x: 0,
    y: 0,
    z: 0,
  }) as BoardItem;

let root: Root | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

const show = (
  item: BoardItem,
  groundBehind: "light" | "dark" = "light",
  active: BrandKit | null = kit
) => {
  const onPatch = vi.fn();
  host = document.createElement("div");
  document.body.append(host);
  const made = createRoot(host);
  root = made;
  const control = (
    <LogoLinkControl
      groundBehind={groundBehind}
      item={item}
      onPatch={onPatch}
    />
  );
  act(() =>
    made.render(
      active ? <FixedBrand kit={active}>{control}</FixedBrand> : control
    )
  );
  return onPatch;
};

const button = (name: string): HTMLButtonElement => {
  const found = [...(host?.querySelectorAll("button") ?? [])].find(
    (b) => b.textContent === name
  );
  if (!found) {
    throw new Error(`No ${name} button`);
  }
  return found;
};

const press = (name: string) => act(() => button(name).click());

describe("a logo layer's link to the brand's logo", () => {
  it("switches a linked logo to the dark one", () => {
    const onPatch = show(
      picture("https://x/mark.svg", {
        kitLogo: { ground: "light", kitId: "k1" },
      })
    );
    expect(button("Light").getAttribute("aria-pressed")).toBe("true");
    press("Dark");
    expect(onPatch).toHaveBeenCalledWith({
      config: { kitLogo: { ground: "dark", kitId: "k1" } },
      imageUrl: "https://x/mark-white.svg",
      thumbUrl: "https://x/mark-white.svg",
    });
  });

  it("Auto shows the logo for the colour behind it", () => {
    const onPatch = show(
      picture("https://x/mark.svg", {
        kitLogo: { ground: "light", kitId: "k1" },
      }),
      "dark"
    );
    expect(button("Auto").getAttribute("aria-pressed")).toBe("false");
    press("Auto");
    expect(onPatch).toHaveBeenCalledWith({
      config: { kitLogo: { auto: true, ground: "dark", kitId: "k1" } },
      imageUrl: "https://x/mark-white.svg",
      thumbUrl: "https://x/mark-white.svg",
    });
  });

  it("marks Auto, not Light, on an Auto logo", () => {
    show(
      picture("https://x/mark.svg", {
        kitLogo: { auto: true, ground: "light", kitId: "k1" },
      })
    );
    expect(button("Auto").getAttribute("aria-pressed")).toBe("true");
    expect(button("Light").getAttribute("aria-pressed")).toBe("false");
  });

  it("unlinks and keeps the picture", () => {
    const onPatch = show(
      picture("https://x/mark.svg", {
        fit: "contain",
        kitLogo: { ground: "light", kitId: "k1" },
      })
    );
    press("Unlink");
    expect(onPatch).toHaveBeenCalledWith({
      config: { fit: "contain" },
      imageUrl: "https://x/mark.svg",
      thumbUrl: "https://x/mark.svg",
    });
  });

  it("links a plain copy of the brand's logo", () => {
    const onPatch = show(picture("https://x/mark-white.svg"));
    press("Link");
    expect(onPatch).toHaveBeenCalledWith(
      expect.objectContaining({
        config: { kitLogo: { ground: "dark", kitId: "k1" } },
      })
    );
  });

  it("links another version of the logo as Auto", () => {
    const onPatch = show(picture("https://x/alt.svg"), "dark");
    press("Link");
    expect(onPatch).toHaveBeenCalledWith({
      config: { kitLogo: { auto: true, ground: "dark", kitId: "k1" } },
      imageUrl: "https://x/mark-white.svg",
      thumbUrl: "https://x/mark-white.svg",
    });
  });

  it("finds the brand from the picture when none is picked", () => {
    listed.kits = [kit];
    const onPatch = show(picture("https://x/mark.svg"), "light", null);
    press("Link");
    expect(onPatch).toHaveBeenCalledWith(
      expect.objectContaining({
        config: { kitLogo: { ground: "light", kitId: "k1" } },
      })
    );
    listed.kits = [];
  });

  it("shows nothing for a picture that is not the brand's logo", () => {
    show(picture("https://x/photo.jpg"));
    expect(host?.textContent).toBe("");
  });
});
