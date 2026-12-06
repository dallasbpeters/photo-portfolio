import { expect, it } from "vitest";
import { deployFiles, projectNameFor } from "../../../api/_lib/siteDeploy";

/** A board's site to Vercel: a safe project name, and only its own pages. */

it("names the Vercel project for the site's address", () => {
  expect(projectNameFor("acme-spring")).toBe("site-acme-spring");
  expect(projectNameFor("Acme Spring!!")).toBe("site-acme-spring");
});

it("takes Export site's pages, with a home page, and nothing else", () => {
  const home = { html: "<h1>Hi</h1>", path: "index.html" };
  expect(deployFiles([home, { html: "x", path: "about.html" }])).toEqual([
    { data: "<h1>Hi</h1>", file: "index.html" },
    { data: "x", file: "about.html" },
  ]);
  expect(deployFiles([{ html: "x", path: "about.html" }])).toBeNull();
  expect(deployFiles([home, { html: "x", path: "../secret.html" }])).toBeNull();
  expect(deployFiles([home, { html: "x", path: "api/run.js" }])).toBeNull();
  expect(deployFiles([])).toBeNull();
});
