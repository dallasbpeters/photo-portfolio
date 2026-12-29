import { describe, expect, it } from "vitest";
import {
  alreadySent,
  fieldsFor,
  fileNameOf,
  type ImageFields,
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
      fldName: "Dusk / roof",
      fldPic: [{ filename: fileNameOf(image), url: image.url }],
      fldUrl: image.url,
      fldW: 1200,
    });
    expect(fileNameOf(image)).toBe(`Dusk - roof ${image.id}.webp`);
  });
});

describe("alreadySent", () => {
  it("knows an image by its link or by its id in a file name", () => {
    const fields = fieldsFor(table) as ImageFields;
    const byLink = alreadySent(
      [{ fields: { fldUrl: image.url }, id: "rec1" }],
      fields
    );
    expect(byLink(image)).toBe(true);
    const byFile = alreadySent(
      [{ fields: { fldPic: [{ filename: fileNameOf(image) }] }, id: "rec2" }],
      { ...fields, url: undefined }
    );
    expect(byFile(image)).toBe(true);
    expect(alreadySent([], fields)(image)).toBe(false);
  });
});
