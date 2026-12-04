import { expect, it } from "vitest";
import { cleanPageSections } from "../../config/pageSections.js";
import {
  sharedSectionStyle,
  styledLikeThePage,
  withSharedSectionStyle,
} from "../../config/sectionShared.js";

const page = () =>
  cleanPageSections([
    {
      id: "menu",
      placement: "stage",
      stage: { frontCard: { sectionTitle: "Hi" }, links: [{ label: "A" }] },
    },
    { anchor: "a", heading: "A", id: "a", placement: "section" },
    { anchor: "f", heading: "F", id: "f", placement: "footer" },
    { id: "s", placement: "story", story: {} },
    { id: "sky", placement: "sky", sky: {} },
  ]);

it("sets the width, fonts and text color on every section and card at once", () => {
  const heading = { fontFamily: "Georgia", fontSize: 72 };
  const body = { fontFamily: "Inter", fontSize: 20 };
  const all = withSharedSectionStyle(page(), {
    bodyFont: body,
    color: "#ffffff",
    headingFont: heading,
    maxWidth: 48,
  });
  for (const id of ["a", "f", "s"]) {
    const s = all.find((x) => x.id === id);
    expect(s?.headingFont).toEqual(heading);
    expect(s?.bodyFont).toEqual({ ...body, color: "#ffffff" });
    expect(s?.layout?.maxWidth).toBe(48);
  }
  const stage = all.find((x) => x.id === "menu")?.stage;
  expect(stage?.frontCard).toMatchObject({
    sectionBodyFont: body,
    sectionInk: "#ffffff",
    sectionTitleFont: heading,
  });
  expect((stage?.links as object[] | undefined)?.[0]).toMatchObject({
    sectionTitleFont: heading,
  });
  expect(all.find((x) => x.id === "sky")).toEqual(
    page().find((x) => x.id === "sky")
  );
  expect(sharedSectionStyle(all)).toMatchObject({
    color: "#ffffff",
    maxWidth: 48,
  });
});

it("keeps a section's own font when only the color changes", () => {
  const [, styled] = withSharedSectionStyle(
    withSharedSectionStyle(page(), { bodyFont: { fontSize: 18 } }),
    { color: "#123456" }
  );
  expect(styled.bodyFont).toEqual({ color: "#123456", fontSize: 18 });
});

it("gives a new section the page's style", () => {
  const all = withSharedSectionStyle(page(), {
    headingFont: { fontSize: 64 },
    maxWidth: 40,
  });
  const fresh = styledLikeThePage(
    {
      anchor: "n",
      body: "",
      eyebrow: "",
      heading: "New",
      href: "",
      id: "n",
      linkLabel: "",
      placement: "section",
    },
    all
  );
  expect(fresh.headingFont).toEqual({ fontSize: 64 });
  expect(fresh.layout?.maxWidth).toBe(40);
});
