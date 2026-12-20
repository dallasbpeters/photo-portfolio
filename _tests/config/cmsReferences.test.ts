import { expect, it } from "vitest";
import { bindPage } from "../../config/cmsBinding.js";
import {
  type CmsCollection,
  type CmsItem,
  cleanCollection,
  cleanItem,
} from "../../config/cmsModel.js";
import {
  createConcept,
  createConceptElement,
} from "../../config/conceptDefaults.js";
import type { PageDesign } from "../../config/pageDesign.js";

/** A project names several services; a list inside its list shows just those. */

const services: CmsCollection = {
  fields: [],
  id: "services",
  name: "Services",
  slug: "services",
};
const projects = cleanCollection({
  fields: [
    {
      collectionId: "services",
      id: "offers",
      name: "Services",
      type: "references",
    },
  ],
  id: "projects",
  name: "Projects",
}) as CmsCollection;
const item = (
  collectionId: string,
  id: string,
  title: string,
  values: CmsItem["values"] = {}
): CmsItem => ({
  collectionId,
  id,
  slug: id,
  sortOrder: 0,
  status: "published",
  title,
  values,
});

it("keeps a multi-reference's items, each once, in order", () => {
  expect(projects.fields[0]).toMatchObject({
    collectionId: "services",
    type: "references",
  });
  const kept = cleanItem(projects, {
    id: "p",
    title: "P",
    values: { offers: "s2, s1,s2,bad id!" },
  });
  expect(kept?.values.offers).toBe("s2,s1");
});

it("fills a list inside a list with the outer item's own items", () => {
  const word = { ...createConceptElement("text"), id: "service-name" };
  const inner = {
    ...createConceptElement("group"),
    group: { elements: [word] },
    id: "inner",
  } as ReturnType<typeof createConceptElement>;
  const title = { ...createConceptElement("text"), id: "project-name" };
  const outer = {
    ...createConceptElement("group"),
    group: { elements: [title, inner] },
    id: "outer",
  } as ReturnType<typeof createConceptElement>;
  const page: PageDesign = {
    boxes: {},
    cms: {
      bindings: {
        "project-name": { field: "title", to: "text" },
        "service-name": { field: "title", to: "text" },
      },
      lists: {
        inner: { collectionId: "services", from: "offers", limit: 10 },
        outer: { collectionId: "projects", limit: 10 },
      },
    },
    concept: { ...createConcept(), elements: [outer] },
    height: 600,
    kitId: null,
    version: 1,
    width: 1000,
  };
  const bound = bindPage(
    page,
    {
      collections: [services, projects],
      items: [
        item("services", "s1", "Design"),
        item("services", "s2", "Build"),
        item("services", "s3", "Host"),
        item("projects", "p1", "Atlas", { offers: "s2,s1" }),
        item("projects", "p2", "Digit", { offers: "s3" }),
      ],
    },
    null
  );
  const copies = bound.concept.elements[0]?.group?.elements ?? [];
  const names = (at: number) =>
    copies.filter((el) => el.group)[at]?.group?.elements.map((el) => el.text);
  expect(names(0)).toEqual(["Build", "Design"]);
  expect(names(1)).toEqual(["Host"]);
});
