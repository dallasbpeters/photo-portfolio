import { describe, expect, it } from "vitest";
import type { getSql } from "../../../api/_lib/db.js";
import {
  publicImagesAction,
  publicImagesAnswer,
} from "../../../api/_lib/publicImages.js";

const COLLECTION = "11111111-2222-3333-4444-555555555555";
const IMAGE = "99999999-2222-3333-4444-555555555555";

type Answer = unknown[] | Error;

const fakeSql = (answers: Answer[]) => {
  const texts: string[] = [];
  let call = 0;
  const sql = ((strings: TemplateStringsArray) => {
    texts.push(strings.join("?"));
    const answer = answers[call] ?? [];
    call += 1;
    return answer instanceof Error
      ? Promise.reject(answer)
      : Promise.resolve(answer);
  }) as unknown as ReturnType<typeof getSql>;
  return { sql, texts };
};

describe("publicImagesAnswer", () => {
  it("serves a public collection without the key", async () => {
    const { sql } = fakeSql([
      [{ "?column?": 1 }],
      [{ id: COLLECTION, name: "Viaskai" }],
      [],
    ]);
    const answer = await publicImagesAnswer(sql, { images: COLLECTION });
    expect(answer?.status).toBe(200);
    expect(answer?.body).toMatchObject({ collection: { name: "Viaskai" } });
  });

  it("lets one image through when its collection is public", async () => {
    const { sql } = fakeSql([
      [{ collection_id: COLLECTION }],
      [{ "?column?": 1 }],
      [],
    ]);
    const answer = await publicImagesAnswer(sql, { images: `image:${IMAGE}` });
    expect(answer).not.toBeNull();
  });

  it("needs the key for anything else", async () => {
    const { sql } = fakeSql([[]]);
    expect(await publicImagesAnswer(sql, { images: COLLECTION })).toBeNull();
    expect(await publicImagesAnswer(sql, { images: "collections" })).toBeNull();
    expect(
      await publicImagesAnswer(sql, { images: `kit:${COLLECTION}` })
    ).toBeNull();
  });

  it("treats a missing table as nothing public", async () => {
    const { sql } = fakeSql([new Error("relation does not exist")]);
    expect(await publicImagesAnswer(sql, { images: COLLECTION })).toBeNull();
  });
});

describe("publicImagesAction", () => {
  it("turns it on, off, or only reads it", async () => {
    const on = fakeSql([[], [{ "?column?": 1 }]]);
    expect(
      (await publicImagesAction(on.sql, COLLECTION, { public: true })).body
    ).toEqual({ public: true });
    expect(on.texts[0]).toContain("INSERT INTO public_image_collections");

    const off = fakeSql([[], []]);
    expect(
      (await publicImagesAction(off.sql, COLLECTION, { public: false })).body
    ).toEqual({ public: false });
    expect(off.texts[0]).toContain("DELETE FROM public_image_collections");

    const read = fakeSql([[]]);
    await publicImagesAction(read.sql, COLLECTION, {});
    expect(read.texts).toHaveLength(1);
  });
});
