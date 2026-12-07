import { expect, it } from "vitest";
import { isManagedProject } from "../../../api/_lib/vercelApi.js";

/** The Sites list holds the photo sites: this repo's projects built from its root. */

const link = { org: "dallasbpeters", repo: "photo-portfolio", type: "github" };
const REPO = "dallasbpeters/photo-portfolio";

it("counts a project built from the repo's root as a site", () => {
  expect(isManagedProject({ id: "1", link, name: "addison" }, REPO)).toBe(true);
  expect(
    isManagedProject({ id: "2", link, name: "cyan", rootDirectory: "" }, REPO)
  ).toBe(true);
  expect(
    isManagedProject({ id: "3", link, name: "x", rootDirectory: "./" }, REPO)
  ).toBe(true);
});

it("leaves out a project built from a folder, such as the eve agent", () => {
  expect(
    isManagedProject(
      { id: "4", link, name: "eve", rootDirectory: "agents/audit" },
      REPO
    )
  ).toBe(false);
});

it("leaves out another repo's project", () => {
  expect(
    isManagedProject(
      { id: "5", link: { ...link, repo: "other" }, name: "other" },
      REPO
    )
  ).toBe(false);
});
