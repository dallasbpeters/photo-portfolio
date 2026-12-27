import { existsSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { CompositionProps } from "../../../../../apps/remotion/viaskai/types/constants";
import { DEFAULT_STUDIO_TEXT } from "../../../../../apps/remotion/viaskai/types/copy";
import {
  DEFAULT_AUDIO,
  type Track,
  TRACK_NAMES,
  TRACKS,
} from "../../../../../apps/remotion/viaskai/types/tracks";

const PUBLIC = path.resolve("apps/remotion/viaskai/public");

it("lists every track once, in the menu and in the table", () => {
  expect([...TRACK_NAMES].sort()).toEqual(Object.keys(TRACKS).sort());
});

it.each(TRACK_NAMES)("has the file for %s", (name) => {
  const { file }: Track = TRACKS[name];
  expect(file === undefined || existsSync(path.join(PUBLIC, file))).toBe(true);
});

it("plays the video's own music when no track is picked", () => {
  const props = CompositionProps.parse({ logo: {}, text: DEFAULT_STUDIO_TEXT });
  expect(props.audio).toEqual(DEFAULT_AUDIO);
  expect(props.audio.track).toBe("Video default");
});
