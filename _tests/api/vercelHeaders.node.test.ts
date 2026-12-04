import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

/** The rules in vercel.json that apply to a path, in their order. */
const headersFor = (path: string) => {
  const config = JSON.parse(readFileSync("vercel.json", "utf8")) as {
    headers: { headers: { key: string; value: string }[]; source: string }[];
  };
  return config.headers
    .filter((rule) => new RegExp(`^${rule.source}$`).test(path))
    .flatMap((rule) => rule.headers);
};
const frame = (path: string) =>
  headersFor(path)
    .filter((h) => h.key === "X-Frame-Options")
    .map((h) => h.value);

it("lets the brand guide frame a live site page, and nothing else frame it", () => {
  // The guide's Website section shows /s/<site>/ in a frame on the same site.
  expect(frame("/s/viaskai-landing-page/")).toEqual(["SAMEORIGIN"]);
  expect(frame("/brand/viaskai")).toEqual(["SAMEORIGIN"]);
  // Everything else still refuses to be framed.
  expect(frame("/admin")).toEqual(["DENY"]);
  expect(frame("/home.html")).toEqual(["DENY"]);
});
