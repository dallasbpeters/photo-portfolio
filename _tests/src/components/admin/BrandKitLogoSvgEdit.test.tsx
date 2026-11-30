import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type BrandKitDoc, EMPTY_KIT } from "../../../../config/brandKit.js";

/**
 * Editing a kit logo from the kit: Edit opens the SVG editor on the logo,
 * and Save puts the new file in the same row, so every place that reads the
 * kit's logo changes, and no second "edit" logo is added.
 */

const uploadImageFile = vi.fn(async (_file: File) => ({
  url: "https://example.test/edited.svg",
}));
vi.mock("../../../../src/services/portfolioService", async (importOriginal) => {
  const real =
    await importOriginal<
      typeof import("../../../../src/services/portfolioService")
    >();
  return {
    ...real,
    portfolioService: { ...real.portfolioService, uploadImageFile },
  };
});
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const { LogoEditor } = await import(
  "../../../../src/components/admin/BrandKitLogoEditor"
);

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100" viewBox="0 0 200 100"><rect x="20" y="20" width="160" height="60" fill="#041045"/></svg>`;
const svgUrl = (name: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(SVG)}#${name}.svg`;

const logo = (label: string, url: string) => ({
  clearSpace: 0.5,
  label,
  minWidth: 24,
  rules: "",
  url,
});

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

const wait = () =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, 100)));

/** Waits, a tenth of a second at a time, for up to two seconds. */
const until = async (done: () => boolean, tries = 20): Promise<void> => {
  if (done() || tries === 0) {
    return;
  }
  await wait();
  await until(done, tries - 1);
};

const button = (label: string) =>
  [...document.querySelectorAll("button")].find(
    (b) =>
      b.textContent === label ||
      (b.getAttribute("aria-label") ?? "").startsWith(label)
  ) as HTMLButtonElement | undefined;

describe("editing a kit logo", () => {
  it("replaces the edited row's file and keeps the rest", async () => {
    const doc: BrandKitDoc = {
      ...EMPTY_KIT,
      logos: [
        logo("Logo on light", "https://example.test/main.svg?x=1"),
        logo("Logo on dark", "https://example.test/dark.svg"),
      ],
    };
    // The editor reads the logo, so the first row points at a real drawing.
    doc.logos[0] = { ...doc.logos[0], url: svgUrl("main") };
    const onChange = vi.fn();
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() => root?.render(<LogoEditor doc={doc} onChange={onChange} />));

    await act(async () => button("Edit Logo on light")?.click());
    await until(() => Boolean(button("Save")));
    expect(button("Save")).toBeDefined();
    await act(async () => button("Save")?.click());
    await until(() => onChange.mock.calls.length > 0);

    expect(uploadImageFile).toHaveBeenCalledTimes(1);
    expect(uploadImageFile.mock.calls[0][0].name).toBe("Logo on light.svg");
    const next = onChange.mock.calls[0][0] as BrandKitDoc;
    expect(next.logos).toHaveLength(2);
    expect(next.logos[0]).toMatchObject({
      label: "Logo on light",
      url: "https://example.test/edited.svg",
    });
    expect(next.logos[1]).toEqual(doc.logos[1]);
  });

  it("offers no Edit for a logo that is not an SVG", () => {
    const doc: BrandKitDoc = {
      ...EMPTY_KIT,
      logos: [logo("Photo mark", "https://example.test/mark.png")],
    };
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() => root?.render(<LogoEditor doc={doc} onChange={vi.fn()} />));
    expect(button("Edit Photo mark")).toBeUndefined();
  });
});
