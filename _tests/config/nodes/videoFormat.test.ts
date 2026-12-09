import { expect, it } from "vitest";
import {
  VIDEO_ASPECT,
  videoFormatFields,
  videoFormatOptions,
} from "../../../config/nodes/videoFormat";

/** A Video node's shape and quality: offered and sent as the model takes them. */

const VEO = "fal-ai/veo3.1/image-to-video";

it("offers the shapes the model takes, and none for one that takes none", () => {
  expect(videoFormatOptions(VEO, "aspect_ratio")).toEqual(["16:9", "9:16"]);
  expect(videoFormatOptions("fal-ai/flux/dev", "aspect_ratio")).toBeNull();
  expect(videoFormatOptions("not/a/model", "aspect_ratio")).toBeNull();
});

it("can save any shape some model takes, including the vertical one", () => {
  expect(VIDEO_ASPECT.kind === "select" && VIDEO_ASPECT.options).toEqual(
    expect.arrayContaining(["auto", "9:16", "16:9", "1:1"])
  );
});

it("sends a shape only where the model takes that value", () => {
  expect(videoFormatFields(VEO, { aspect: "9:16" })).toEqual({
    aspect_ratio: "9:16",
  });
  expect(videoFormatFields(VEO, { aspect: "1:1" })).toEqual({});
  expect(videoFormatFields(VEO, { aspect: "auto" })).toEqual({});
  expect(videoFormatFields("not/a/model", { aspect: "9:16" })).toEqual({});
});
