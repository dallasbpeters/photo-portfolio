import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { getSql } from "../../../api/_lib/db.js";
import {
  hasImagesKey,
  type ImageRow,
  imagesAnswer,
} from "../../../api/_lib/imagesApi.js";

const COLLECTION = "11111111-2222-3333-4444-555555555555";

const row = (id: string, kind = "image"): ImageRow => ({
  ai_description: "a warm room",
  alt: null,
  colors: ["#aa5500"],
  created_at: "2026-12-01T00:00:00Z",
  height: "800",
  id,
  kind,
  title: `Photo ${id}`,
  url: `https://x.public.blob.vercel-storage.com/${id}.jpg`,
  width: 1200,
});

const fakeSql = (answers: unknown[][]) => {
  let call = 0;
  return ((..._args: unknown[]) => {
    const rows = answers[call] ?? [];
    call += 1;
    return Promise.resolve(rows);
  }) as unknown as ReturnType<typeof getSql>;
};

describe("hasImagesKey", () => {
  beforeEach(() => vi.stubEnv("IMAGES_API_KEY", "right-key"));
  afterEach(() => vi.unstubAllEnvs());

  it("takes the key from the header or the query", () => {
    expect(hasImagesKey("right-key", undefined)).toBe(true);
    expect(hasImagesKey(undefined, "right-key")).toBe(true);
  });

  it("refuses a wrong key, and every key when none is set", () => {
    expect(hasImagesKey("wrong", undefined)).toBe(false);
    vi.stubEnv("IMAGES_API_KEY", "");
    expect(hasImagesKey("", "")).toBe(false);
  });
});

describe("imagesAnswer", () => {
  it("serves a collection's images, filtered and paged", async () => {
    const sql = fakeSql([
      [{ id: COLLECTION, name: "Brand photos" }],
      [row("a"), row("b", "video"), row("c")],
    ]);
    const answer = await imagesAnswer(sql, {
      images: COLLECTION,
      kind: "image",
      limit: "1",
      offset: "1",
    });
    expect(answer.status).toBe(200);
    const body = answer.body as {
      images: { height: number; id: string }[];
      total: number;
    };
    expect(body.total).toBe(2);
    expect(body.images.map((i) => i.id)).toEqual(["c"]);
    expect(body.images[0]?.height).toBe(800);
  });

  it("says 404 for an id that is not a collection", async () => {
    expect((await imagesAnswer(fakeSql([]), { images: "nope" })).status).toBe(
      404
    );
    expect(
      (await imagesAnswer(fakeSql([[]]), { images: COLLECTION })).status
    ).toBe(404);
  });

  it("serves one image by its id, with its collection", async () => {
    const id = "99999999-8888-7777-6666-555555555555";
    const answer = await imagesAnswer(
      fakeSql([
        [{ ...row(id), collection_id: COLLECTION, collection_name: "Rooms" }],
      ]),
      { images: `image:${id}` }
    );
    expect(answer.status).toBe(200);
    expect(answer.body).toMatchObject({
      collection: { id: COLLECTION, name: "Rooms" },
      image: {
        height: 800,
        id,
        url: `https://x.public.blob.vercel-storage.com/${id}.jpg`,
      },
    });
  });

  it("says 404 for an image that is not there", async () => {
    expect(
      (await imagesAnswer(fakeSql([]), { images: "image:nope" })).status
    ).toBe(404);
    expect(
      (await imagesAnswer(fakeSql([[]]), { images: `image:${COLLECTION}` }))
        .status
    ).toBe(404);
  });
});
