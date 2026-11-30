import { afterEach, expect, it, vi } from "vitest";

vi.mock("../../../api/_lib/persistGenerated.js", () => ({
  persistSvgText: vi.fn(() => Promise.resolve("https://stored.example/x.svg")),
}));

const { isOurBlob, readEdit } = await import("../../../api/_lib/svgEdit.js");

const ELSEWHERE = /own file store/;
const NOT_SVG = /not an SVG/;

const BLOB = "https://abc123.public.blob.vercel-storage.com/boards/svg/a.svg";

afterEach(() => vi.unstubAllGlobals());

it("only takes files from the board's own blob store", () => {
  expect(isOurBlob(BLOB)).toBe(true);
  expect(isOurBlob("https://evil.example/a.svg")).toBe(false);
  expect(isOurBlob("http://abc123.public.blob.vercel-storage.com/a.svg")).toBe(
    false
  );
  expect(isOurBlob("not a url")).toBe(false);
});

it("reads an uploaded edit of any size back from its address", async () => {
  // Far past the old 1 MB refusal.
  const big = `<svg viewBox="0 0 10 10">${"<g/>".repeat(1_000_000)}</svg>`;
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(new Response(big)))
  );
  const edit = await readEdit({ url: BLOB });
  expect(typeof edit).toBe("object");
  expect(edit).toMatchObject({ url: BLOB });
});

it("refuses an address elsewhere, or a file that is not an SVG", async () => {
  expect(await readEdit({ url: "https://evil.example/a.svg" })).toMatch(
    ELSEWHERE
  );
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(new Response("<html></html>")))
  );
  expect(await readEdit({ url: BLOB })).toMatch(NOT_SVG);
});

it("still stores a small SVG sent inline", async () => {
  expect(await readEdit({ svg: "<svg></svg>" })).toEqual({
    svg: "<svg></svg>",
    url: "https://stored.example/x.svg",
  });
});
