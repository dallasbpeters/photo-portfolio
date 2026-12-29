import { describe, expect, it } from "vitest";
import {
  fieldsFor,
  fileNameOf,
  type ImageFields,
  planSend,
  rowFinder,
  rowOf,
} from "../../../api/_lib/imagesAirtable.js";
import type { ApiImage } from "../../../api/_lib/imagesApi.js";
import type { AirtableTable } from "../../../config/airtable.js";

const NO_ATTACHMENT = /no Attachment field/;

const table: AirtableTable = {
  fields: [
    { id: "fldName", name: "Name", type: "singleLineText" },
    { id: "fldPic", name: "Picture", type: "multipleAttachments" },
    { id: "fldUrl", name: "Link", type: "url" },
    { id: "fldDesc", name: "Description", type: "multilineText" },
    { id: "fldW", name: "Width", type: "number" },
    { id: "fldId", name: "Image ID", type: "singleLineText" },
  ],
  id: "tblTTTTTTTTTTTTTT",
  name: "Images",
  primaryFieldId: "fldName",
};

const image: ApiImage = {
  alt: null,
  colors: ["#112233", "#445566"],
  createdAt: "2026-12-01T00:00:00.000Z",
  description: "Blue hour",
  height: 800,
  id: "11111111-2222-3333-4444-555555555555",
  kind: "image",
  title: "Dusk / roof",
  url: "https://x.public.blob.vercel-storage.com/dusk.webp",
  width: 1200,
};

describe("fieldsFor", () => {
  it("finds the picture, name, link and named fields", () => {
    expect(fieldsFor(table)).toEqual({
      alt: undefined,
      colors: undefined,
      description: "fldDesc",
      height: undefined,
      imageId: "fldId",
      name: "fldName",
      picture: "fldPic",
      url: "fldUrl",
      width: "fldW",
    });
  });

  it("says why a table with no Attachment field can't take images", () => {
    const plain = { ...table, fields: table.fields.slice(0, 1) };
    expect(fieldsFor(plain)).toMatch(NO_ATTACHMENT);
  });
});

describe("rowOf", () => {
  it("puts the image in the cells the table has", () => {
    const fields = fieldsFor(table) as ImageFields;
    expect(rowOf(image, fields)).toEqual({
      fldDesc: "Blue hour",
      fldId: image.id,
      fldName: "Dusk / roof",
      fldPic: [{ filename: fileNameOf(image), url: image.url }],
      fldUrl: image.url,
      fldW: 1200,
    });
    expect(fileNameOf(image)).toBe(`Dusk - roof ${image.id}.webp`);
  });
});

describe("rowFinder", () => {
  it("knows an image by its Image ID, its link, or its id in a file name", () => {
    const fields = fieldsFor(table) as ImageFields;
    const byId = rowFinder(
      [{ fields: { fldId: image.id, fldUrl: "old" }, id: "rec0" }],
      fields
    );
    expect(byId(image)?.id).toBe("rec0");
    const byLink = rowFinder(
      [{ fields: { fldUrl: image.url }, id: "rec1" }],
      fields
    );
    expect(byLink(image)?.id).toBe("rec1");
    const byFile = rowFinder(
      [{ fields: { fldPic: [{ filename: fileNameOf(image) }] }, id: "rec2" }],
      { ...fields, url: undefined }
    );
    expect(byFile(image)?.id).toBe("rec2");
    expect(rowFinder([], fields)(image)).toBeUndefined();
  });
});

describe("planSend", () => {
  const fields = fieldsFor(table) as ImageFields;
  const other: ApiImage = {
    ...image,
    id: "99999999-2222-3333-4444-555555555555",
    url: "https://x.public.blob.vercel-storage.com/other.webp",
  };

  it("adds new images and leaves up-to-date rows alone", () => {
    const plan = planSend(
      [image, other],
      [{ fields: { fldId: image.id, fldUrl: image.url }, id: "rec1" }],
      fields
    );
    expect(plan.create).toHaveLength(1);
    expect(plan.create[0]?.fldId).toBe(other.id);
    expect(plan.update).toEqual([]);
    expect(plan.skipped).toBe(1);
  });

  it("swaps the picture of an edited image into its own row", () => {
    const plan = planSend(
      [image],
      [{ fields: { fldId: image.id, fldUrl: "https://old.jpg" }, id: "rec1" }],
      fields
    );
    expect(plan.create).toEqual([]);
    expect(plan.update).toEqual([
      {
        fields: {
          fldPic: [{ filename: fileNameOf(image), url: image.url }],
          fldUrl: image.url,
          fldW: 1200,
        },
        id: "rec1",
      },
    ]);
  });

  it("fills the Image ID of a row sent before the field existed", () => {
    const plan = planSend(
      [image],
      [{ fields: { fldUrl: image.url }, id: "rec1" }],
      fields
    );
    expect(plan.update).toEqual([{ fields: { fldId: image.id }, id: "rec1" }]);
  });
});
