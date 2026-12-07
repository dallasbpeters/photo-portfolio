import { expect, it } from "vitest";
import { fontRefCss, parseFontRef } from "../../config/fontRef.js";

/** A kit's typeface as the stylesheet an app loads it from. */

const css = (ref: string) => {
  const parsed = parseFontRef(ref);
  return parsed ? fontRefCss(parsed) : "not a ref";
};

it("finds each source's stylesheet", () => {
  expect(css("f:oswald:Oswald")).toContain(
    "api.fontshare.com/v2/css?f[]=oswald"
  );
  expect(css("g:Public Sans")).toContain(
    "fonts.googleapis.com/css?family=Public+Sans"
  );
  expect(css("a:snj7bfs:alternate-gothic-no-3-d")).toBe(
    "https://use.typekit.net/snj7bfs.css"
  );
});

it("has none for the app's own families", () => {
  expect(css("p:inter")).toBeNull();
});
