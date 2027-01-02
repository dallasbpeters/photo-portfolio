import { beforeEach, describe, expect, it, vi } from "vitest";
import { type BrandKitDoc, EMPTY_KIT } from "../../../config/brandKit.js";
import { COVER_MODELS } from "../../../config/coverModels.js";
import {
  COVER_SIZES,
  MAX_COVER_IDEA,
  MAX_COVER_STYLE,
} from "../../../config/coverScene.js";
import { COVER_TEMPLATES } from "../../../config/coverTemplates.js";
import { falRefuses } from "./falContract.js";

/**
 * Every request a cover can lead to, held to what fal says it takes: each
 * model, at each size, with no references, one and four, and changing a
 * cover. fal is stood in for where its answer would come back, so what is
 * checked is the body that would have been posted.
 */

vi.mock("../../../api/_lib/claudeVision.js", () => ({
  describeWithClaude: () => Promise.resolve("A hand lifts one glass slide."),
}));
vi.mock("../../../api/_lib/coverPictures.js", () => ({
  pictureForModel: (url: string) => Promise.resolve(url),
}));
vi.mock("../../../api/_lib/persistGenerated.js", () => ({
  persistGenerated: () => Promise.resolve("https://store.example.com/kept.png"),
  persistSvgText: () => Promise.resolve("https://store.example.com/kept.svg"),
}));

vi.mock("../../../api/_lib/coverCut.js", () => ({
  cutPicture: () => Promise.resolve(null),
}));

const { coverImage, readCoverRequest } = await import(
  "../../../api/_lib/coverImage.js"
);

const DRAWN = "https://fal.example.com/drawn.webp";
const PICTURE = "https://store.example.com/a.png";
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 9"></svg>';

/** More colors, longer names and more words than any real cover has. */
const BIG_KIT: BrandKitDoc = {
  ...EMPTY_KIT,
  palette: Array.from({ length: 30 }, (_, i) => ({
    name: `A rather long name for color number ${i}`,
    role: "",
    value: `#${(i * 8).toString(16).padStart(2, "0")}80c0`,
  })),
};

interface Posted {
  body: Record<string, unknown>;
  endpoint: string;
}
let posted: Posted[] = [];

beforeEach(() => {
  posted = [];
  vi.stubEnv("FAL_API_KEY", "test");
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  vi.stubGlobal("fetch", (url: string, init?: RequestInit) => {
    if (!url.startsWith("https://fal.run/")) {
      return Promise.resolve(new Response(SVG));
    }
    posted.push({
      body: JSON.parse(String(init?.body)),
      endpoint: url.slice("https://fal.run/".length),
    });
    return Promise.resolve(Response.json({ images: [{ url: DRAWN }] }));
  });
});

const refusals = () =>
  posted.flatMap(({ body, endpoint }) =>
    falRefuses(endpoint, body).map((why) => `${endpoint} ${why}`)
  );

const ask = (model: string, size: string, more: Record<string, unknown>) =>
  coverImage(
    BIG_KIT,
    readCoverRequest({
      exact: true,
      idea: "x".repeat(MAX_COVER_IDEA),
      model,
      size,
      style: "y".repeat(MAX_COVER_STYLE),
      ...more,
    })
  );

const picturesOf = (count: number, use: string) =>
  Array.from({ length: count }, (_, i) => ({ url: `${PICTURE}?${i}`, use }));

const CASES = COVER_MODELS.flatMap((model) =>
  COVER_SIZES.map((size) => ({ model, size }))
);

describe("what fal is sent", () => {
  it.each(CASES)(
    "$model.id at $size.id is all fields fal takes",
    async ({ model, size }) => {
      for (const references of [
        [],
        picturesOf(1, "style"),
        picturesOf(4, "subject"),
      ]) {
        // biome-ignore lint/performance/noAwaitInLoops: one list of what was posted, read in order
        const made = await ask(model.id, size.id, { references });
        expect(made.url.endsWith(model.format)).toBe(true);
      }
      if (model.references === "any") {
        await ask(model.id, size.id, { changeUrl: PICTURE });
        await ask(model.id, size.id, {
          changeUrl: PICTURE,
          references: picturesOf(4, "subject"),
        });
      }
      expect(posted.length).toBeGreaterThanOrEqual(3);
      expect(refusals()).toEqual([]);
    }
  );

  it.each(COVER_MODELS)(
    "$id is fields fal takes at every social and print size",
    async (model) => {
      for (const { id } of COVER_TEMPLATES) {
        // biome-ignore lint/performance/noAwaitInLoops: one list of what was posted, read in order
        await ask(model.id, id, { references: picturesOf(1, "style") });
      }
      expect(posted.length).toBeGreaterThanOrEqual(COVER_TEMPLATES.length);
      expect(refusals()).toEqual([]);
    }
  );

  it("draws first and then traces, for an SVG with references", async () => {
    await ask("gpt-svg", "cover", { references: picturesOf(2, "style") });
    expect(posted.map(({ endpoint }) => endpoint)).toEqual([
      "openai/gpt-image-2.6/sunburst/edit",
      "fal-ai/recraft/vectorize",
    ]);
    expect(posted[1]?.body).toEqual({ image_url: DRAWN });
  });

  it("logs which field fal refused, and which models have drawn", async () => {
    await ask("nano", "cover", {});
    expect(console.info).toHaveBeenLastCalledWith(
      expect.stringContaining("drawn: nano google/nano-banana-3 cover")
    );
    vi.stubGlobal("fetch", () =>
      Promise.resolve(
        Response.json(
          { detail: [{ loc: ["body", "output_format"], msg: "Not that" }] },
          { status: 422 }
        )
      )
    );
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(ask("nano", "cover", {})).rejects.toThrow("fault in the page");
    expect(String(log.mock.lastCall?.at(-1))).toContain(
      "output_format: Not that"
    );
  });

  it("would have caught both of the requests fal refused", () => {
    const edit = "openai/gpt-image-2.6/sunburst/edit";
    const body = { image_urls: [PICTURE], prompt: "A door." };
    expect(falRefuses(edit, { ...body, output_format: "svg" })).toEqual([
      'output_format: "svg"',
    ]);
    const colors = Array.from({ length: 18 }, () => ({ b: 1, g: 1, r: 1 }));
    expect(
      falRefuses("fal-ai/recraft/v4.1/text-to-vector", {
        colors,
        prompt: "A door.",
      })
    ).toHaveLength(1);
  });
});
