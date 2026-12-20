import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * The animated viaskai logo is built from the kit's main logo when it is
 * asked for, so an edit to that logo is in the animation without a deploy.
 */

const kits = vi.hoisted(() => ({ list: [] as unknown[] }));
vi.mock("../../../api/_lib/brandKitStore.js", () => ({
  loadKits: () => Promise.resolve(kits.list),
}));

const { kitReveal, mainLogo } = await import("../../../api/_lib/kitReveal.js");

const LOGO = `<svg viewBox="0 0 568 151">${[
  '<path d="M4,2h56v147h-56z" fill="#00ab8c"/>',
  '<path d="M202,2h56v147h-56z" fill="#00ab8c"/>',
  ...[32, 118, 144, 276, 340, 438, 522].map(
    (x) => `<path d="M${x},40h40v80h-40z" fill="#020402"/>`
  ),
].join("")}</svg>`;

const kit = (name: string, logos: { label: string; url: string }[]) => ({
  name,
  resolvedDoc: { logos },
});

const sql = {} as never;

afterEach(() => {
  vi.unstubAllGlobals();
  kits.list = [];
});

describe("mainLogo", () => {
  it("takes the first SVG logo for light grounds", () => {
    expect(
      mainLogo([
        { label: "Photo", url: "https://x/a.png" },
        { label: "Animated", url: "https://x/brand/viaskai-reveal.svg" },
        { label: "Logo on dark", url: "https://x/b.svg" },
        { label: "Logo on light", url: "https://x/c.svg" },
        { label: "Icon", url: "https://x/d.svg" },
      ])?.url
    ).toBe("https://x/c.svg");
  });

  it("finds none when every SVG is for dark grounds", () => {
    expect(mainLogo([{ label: "White", url: "https://x/w.svg" }])).toBeNull();
  });
});

describe("kitReveal", () => {
  it("animates the kit's main logo as it is now", async () => {
    kits.list = [
      kit("Other", [{ label: "Logo", url: "https://x/other.svg" }]),
      kit("viaskai", [{ label: "Logo on light", url: "https://x/main.svg" }]),
    ];
    const fetched = vi.fn((_url: string) =>
      Promise.resolve(new Response(LOGO))
    );
    vi.stubGlobal("fetch", fetched);
    const svg = await kitReveal(sql, "viaskai");
    expect(fetched.mock.calls[0]?.[0]).toBe("https://x/main.svg");
    expect(svg).toContain("Built by scripts/viaskai-logo");
    expect(svg).toContain('d="M522,40h40v80h-40z"');
    expect(svg).toContain("data:image/webp;base64,");
  });

  it("refuses a logo that is not [via]skai, rather than drawing it wrong", async () => {
    kits.list = [
      kit("viaskai", [{ label: "Logo on light", url: "https://x/main.svg" }]),
    ];
    vi.stubGlobal("fetch", () =>
      Promise.resolve(
        new Response('<svg viewBox="0 0 1 1"><path d="M0,0h1v1z"/></svg>')
      )
    );
    await expect(kitReveal(sql, "viaskai")).rejects.toThrow(
      "Expected 2 bracket paths"
    );
  });

  it("refuses a logo file that will not load", async () => {
    kits.list = [
      kit("viaskai", [{ label: "Logo on light", url: "https://x/main.svg" }]),
    ];
    vi.stubGlobal("fetch", () =>
      Promise.resolve(new Response("gone", { status: 404 }))
    );
    await expect(kitReveal(sql, "viaskai")).rejects.toThrow("HTTP 404");
  });

  it("says so when there is no such kit", async () => {
    await expect(kitReveal(sql, "viaskai")).rejects.toThrow('No kit "viaskai"');
  });
});

describe("kitReveal with an avatar listed first", () => {
  it("passes over a logo that isn't the wordmark", async () => {
    kits.list = [
      kit("viaskai", [
        { label: "Avatar", url: "https://x/avatar.svg" },
        { label: "Logo on light", url: "https://x/wordmark.svg" },
      ]),
    ];
    const AVATAR = '<svg viewBox="0 0 10 10"><path d="M0,0h10v10h-10z"/></svg>';
    vi.stubGlobal("fetch", (url: string) =>
      Promise.resolve(
        new Response(url.includes("avatar") ? AVATAR : LOGO, { status: 200 })
      )
    );
    const svg = await kitReveal(sql, "viaskai");
    expect(svg).toContain("data-viaskai-reveal");
  });
});
