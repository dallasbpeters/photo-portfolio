import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BoardItem } from "../../../../src/types";

const filtered = new Blob(["filtered"], { type: "image/png" });

vi.mock("../../../../src/boards/filters/filterRender", () => ({
  flattenFilter: vi.fn(async () => filtered),
}));
vi.mock("../../../../src/boards/io/downloadImage", () => ({
  downloadBlob: vi.fn(),
  downloadImage: vi.fn(async () => undefined),
}));

const { flattenFilter } = await import(
  "../../../../src/boards/filters/filterRender"
);
const { downloadBlob, downloadImage } = await import(
  "../../../../src/boards/io/downloadImage"
);
const { savePicture } = await import("../../../../src/boards/io/savePicture");

const photo = (config: Record<string, unknown> | null): BoardItem =>
  ({
    body: "Beach",
    config,
    height: 100,
    id: "p1",
    kind: "photo",
    rotation: 0,
    width: 100,
    x: 0,
    y: 0,
    z: 1,
  }) as BoardItem;

const target = {
  label: "Beach",
  noun: "picture",
  url: "https://x/beach.jpg",
} as const;

describe("savePicture", () => {
  beforeEach(() => vi.clearAllMocks());

  it("saves a filtered picture with its filter drawn in", async () => {
    await savePicture(
      photo({ filter: { id: "risoprint", values: {} } }),
      target
    );
    expect(flattenFilter).toHaveBeenCalledOnce();
    expect(downloadBlob).toHaveBeenCalledWith(filtered, "Beach");
    expect(downloadImage).not.toHaveBeenCalled();
  });

  it("saves an unfiltered picture from its URL", async () => {
    await savePicture(photo(null), target);
    expect(flattenFilter).not.toHaveBeenCalled();
    expect(downloadImage).toHaveBeenCalledWith(target.url, "Beach");
  });

  it("saves a clip as it is, even with a filter set", async () => {
    await savePicture(photo({ filter: { id: "risoprint", values: {} } }), {
      ...target,
      noun: "clip",
    });
    expect(flattenFilter).not.toHaveBeenCalled();
    expect(downloadImage).toHaveBeenCalledOnce();
  });

  it("falls back to the plain file when the filter cannot be drawn", async () => {
    vi.mocked(flattenFilter).mockRejectedValueOnce(new Error("no WebGL"));
    await savePicture(
      photo({ filter: { id: "risoprint", values: {} } }),
      target
    );
    expect(downloadImage).toHaveBeenCalledWith(target.url, "Beach");
  });
});
