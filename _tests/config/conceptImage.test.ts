import { expect, it } from "vitest";
import { bindPage } from "../../config/cmsBinding.js";
import { componentSource } from "../../config/componentSource.js";
import {
  copyComponentLook,
  pasteComponentLook,
} from "../../config/componentStyleTransfer.js";
import {
  createConcept,
  createConceptElement,
} from "../../config/conceptDefaults.js";
import { cleanElement } from "../../config/reviewConcept.js";
import { targetOf } from "../../src/boards/pages/cms/cmsEdit.js";

it("keeps an image's picture, fit and alt text", () => {
  const image = cleanElement({
    imageAlt: "  Dunes at dusk ",
    imageFit: "contain",
    imageUrl: "https://x.test/dunes.jpg",
    kind: "image",
  });
  expect(image).toMatchObject({
    imageAlt: "Dunes at dusk",
    imageFit: "contain",
    imageUrl: "https://x.test/dunes.jpg",
    kind: "image",
  });
});

it("drops a picture that isn't a web address, and the default fit", () => {
  const image = cleanElement({
    imageFit: "cover",
    imageUrl: "javascript:alert(1)",
    kind: "image",
  });
  expect(image.imageUrl).toBeUndefined();
  expect(image.imageFit).toBeUndefined();
  expect(cleanElement({ imageFit: "tile", kind: "image" }).imageFit).toBe(
    undefined
  );
});

it("starts an image with no surface, padding or corners", () => {
  expect(createConceptElement("image")).toMatchObject({
    background: "transparent",
    kind: "image",
    paddingX: 0,
    paddingY: 0,
    radius: 0,
    text: "",
  });
});

const photo = {
  ...createConceptElement("image"),
  imageAlt: "Dunes",
  imageFit: "contain" as const,
  imageUrl: "https://x.test/dunes.jpg",
};

it("exports an image component as a picture filling its box", () => {
  const source = componentSource(photo, "Hero");
  expect(source.tsx).toContain("<img");
  expect(source.tsx).toContain("https://x.test/dunes.jpg");
  expect(source.css).toContain("object-fit: contain");
});

it("pastes an image's look without its picture or alt text", () => {
  const other = {
    ...createConceptElement("image"),
    imageAlt: "Sea",
    imageUrl: "https://x.test/sea.jpg",
  };
  const patch = pasteComponentLook(other, "image", copyComponentLook(photo));
  expect(patch.imageFit).toBe("contain");
  expect(patch).not.toHaveProperty("imageUrl");
  expect(patch).not.toHaveProperty("imageAlt");
});

it("fills an image from a CMS image field, only with a web address", () => {
  const collection = {
    fields: [{ id: "cover", name: "Cover", type: "image" as const }],
    id: "blog",
    name: "Blog",
    slug: "blog",
  };
  const item = (cover: string) => ({
    collectionId: "blog",
    id: "p1",
    slug: "p1",
    sortOrder: 1,
    status: "published" as const,
    title: "Post",
    values: { cover },
  });
  const page = {
    boxes: {},
    cms: {
      bindings: { [photo.id]: { field: "cover", to: "image" as const } },
      lists: {},
    },
    concept: { ...createConcept(), elements: [photo] },
    height: 600,
    kitId: "kit",
    version: 1,
    width: 1000,
  };
  const bound = (cover: string) =>
    bindPage(
      page,
      { collections: [collection], items: [item(cover)] },
      item(cover)
    ).concept.elements[0]?.imageUrl;
  expect(bound("https://x.test/cover.jpg")).toBe("https://x.test/cover.jpg");
  expect(bound("javascript:alert(1)")).toBe("https://x.test/dunes.jpg");
  expect(targetOf("image")).toBe("image");
});
