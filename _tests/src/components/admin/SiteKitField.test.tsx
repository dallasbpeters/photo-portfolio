import "../../../../src/index.css";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EMPTY_KIT } from "../../../../config/brandKit.js";
import type { ConceptStyle } from "../../../../config/conceptStyle.js";
import { SiteKitField } from "../../../../src/components/admin/SiteKitField";
import type { BrandKit } from "../../../../src/services/brandKitService";

/**
 * Site settings' brand kit: picking a kit says which of its buttons and
 * fields the public pages will use.
 */

const style = (kind: ConceptStyle["kind"], name: string): ConceptStyle => ({
  id: `${kind}-${name}`,
  kind,
  look: {},
  name,
});

const kit = (
  id: string,
  name: string,
  componentStyles: ConceptStyle[]
): BrandKit =>
  ({
    createdAt: "2026-11-23T00:00:00.000Z",
    doc: EMPTY_KIT,
    id,
    inherited: [],
    name,
    parentId: null,
    parentName: null,
    resolvedDoc: { ...EMPTY_KIT, componentStyles },
    updatedAt: "2026-11-23T00:00:00.000Z",
    version: 1,
    versionCount: 1,
    versionId: "v1",
  }) as BrandKit;

const KITS = [
  kit("11111111-1111-4111-8111-111111111111", "Studio", [
    style("button", "Primary"),
    style("button", "Ghost"),
    style("input", "Email"),
  ]),
  kit("22222222-2222-4222-8222-222222222222", "Plain", []),
];

vi.mock("../../../../src/hooks/useBrandKits", () => ({
  useBrandKits: () => ({
    error: null,
    isLoading: false,
    kits: KITS,
    refresh: vi.fn(),
  }),
}));

let host: HTMLElement | null = null;
let root: Root | null = null;

const render = async (value: string | null): Promise<HTMLElement> => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  root.render(<SiteKitField labelClass="" onChange={vi.fn()} value={value} />);
  const el = host;
  await vi.waitFor(() => expect(el.textContent).not.toBe(""));
  return el;
};

afterEach(() => {
  root?.unmount();
  host?.remove();
  host = null;
  root = null;
});

describe("SiteKitField", () => {
  it("lists the kit's buttons and field the site will use", async () => {
    const el = await render(KITS[0].id);
    expect(el.textContent).toContain("Main button: Primary");
    expect(el.textContent).toContain("Second button: Ghost");
    expect(el.textContent).toContain("Text field: Email");
  });

  it("says the pages keep their own when the kit has none", async () => {
    const el = await render(KITS[1].id);
    expect(el.textContent).toContain("Plain has no buttons or text fields");
  });

  it("says the pages keep their own buttons with no kit", async () => {
    const el = await render(null);
    expect(el.textContent).toContain("their own buttons");
  });
});
