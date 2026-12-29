import { expect, it } from "vitest";
import {
  LOGO_AT,
  MAIN_FILM_TOTAL,
  musicLevel,
  said,
  SCENES,
} from "../../../../../../apps/remotion/viaskai/src/remotion/MyComp/film/src/mainFilmTiming";

const SCRIPT =
  "When a clinical trial wraps up, somebody has to turn all those tables into a paper. A lot of that is copying numbers from one document to another, then going back to check you copied them right. It’s slow, and one wrong number is a big deal. That’s the kind of work we want to fix at viaskai. We build tools for the people who sit between evidence and action: scientists, researchers and business teams, across the life sciences. Our first one is Pretext. It writes a first draft from your tables. Sections of that draft link back to the table they came from, so you know where to look when you’re checking it. You decide what stays, and nothing goes out until you’ve signed off on it.";

const parts = SCENES.flatMap((scene) => scene.parts);

it("shows the words of the recorded script, all of them and in order", () => {
  expect(parts.map(({ words }) => words).join(" ")).toBe(SCRIPT);
});

it("shows each part in its turn, before the logo", () => {
  const times = [...parts.map(({ at }) => at), LOGO_AT, MAIN_FILM_TOTAL / 30];
  expect(times).toEqual([...times].sort((a, b) => a - b));
});

it("keeps the music down while the voice speaks", () => {
  expect(musicLevel(0)).toBe(1);
  expect(musicLevel(said(20)) < 0.2).toBe(true);
  expect(musicLevel(LOGO_AT + 1)).toBe(1);
});
