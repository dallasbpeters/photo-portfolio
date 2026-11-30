import { describe, expect, it } from "vitest";
import { parseItemFilter } from "../../../api/_lib/itemFilter.js";
import { parseImageConfig } from "../../../api/_lib/layerConfig.js";

describe("a picture's filter on save", () => {
  it("is kept on a picture, as the canvas set it", () => {
    const filter = {
      id: "cyanotype",
      mix: 0.7,
      values: { dark: "#041045", grain: 0.4 },
    };
    expect(parseImageConfig({ filter, radius: 4 })).toEqual({
      filter,
      radius: 4,
    });
  });

  it("keeps a saved filter's own definition", () => {
    const custom = {
      controls: [],
      effects: [{ name: "Halftone" }],
      id: "my-1",
      name: "Mine",
    };
    expect(parseItemFilter({ custom, id: "my-1", values: {} })).toEqual({
      custom,
      id: "my-1",
      values: {},
    });
  });

  it("drops what is not a filter, and bounds what is", () => {
    expect(parseItemFilter({ values: {} })).toBeNull();
    expect(parseItemFilter("cyanotype")).toBeNull();
    expect(
      parseItemFilter({
        id: "cyanotype",
        mix: 4,
        values: { "bad key!": 1, fn: {}, nan: Number.NaN, ok: true },
      })
    ).toEqual({ id: "cyanotype", mix: 1, values: { ok: true } });
    const huge = {
      controls: [],
      effects: [{ name: "x".repeat(40_000) }],
      id: "big",
      name: "Big",
    };
    expect(parseItemFilter({ custom: huge, id: "big", values: {} })).toEqual({
      id: "big",
      values: {},
    });
  });
});

describe("a node's steer on save", () => {
  it("is kept on a generate node", async () => {
    const { parseNodeConfig } = await import(
      "../../../api/_lib/boardItemConfig.js"
    );
    const steer = {
      liked: [],
      rejected: [{ note: "too glossy", url: "https://x.test/a.png" }],
    };
    expect(parseNodeConfig("generate", { steer })?.steer).toEqual(steer);
  });
});
