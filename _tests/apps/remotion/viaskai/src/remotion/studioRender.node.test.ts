import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const FILMS = "apps/remotion/viaskai/src/remotion/MyComp/film/src";
const REFUSED =
  /^(Audio|Html5Audio|Html5Video|OffthreadVideo|Video|continueRender)$/;

const files = readdirSync(FILMS)
  .filter((name) => /\.tsx?$/.test(name))
  .map((name) => ({ name, source: readFileSync(join(FILMS, name), "utf8") }));

/** What a file takes from "remotion" itself. */
const taken = (source: string) =>
  [...source.matchAll(/import \{([^}]*)\} from "remotion";/g)].flatMap(
    ([, names]) => names.split(",").map((name) => name.trim())
  );

it("uses only the parts Studio can render in the browser", () => {
  // The fonts load once for every film, outside any component.
  const components = files.filter(({ name }) => name.endsWith(".tsx"));
  expect(
    components.flatMap(({ name, source }) =>
      taken(source)
        .filter((part) => REFUSED.test(part))
        .map((part) => `${name}: ${part}`)
    )
  ).toEqual([]);
});

it("loads fonts as style rules, so words in drawings keep them", () => {
  expect(
    files
      .filter(({ source }) => source.includes("new FontFace("))
      .map(({ name }) => name)
  ).toEqual([]);
});
