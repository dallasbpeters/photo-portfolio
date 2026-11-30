import { describe, expect, it } from "vitest";
import {
  applyChange,
  applyFilters,
  cleanChange,
  cleanFilters,
  EMPTY_FILTERS,
  filtersFromParams,
  filtersToParams,
  isFiltered,
  type LibraryAsset,
  matchesSearch,
  mergeAssets,
  type PlaceRow,
  tagCounts,
} from "../../config/assetLibrary";

const URL_A = "https://x.public.blob.vercel-storage.com/a.jpg";
const URL_B = "https://x.public.blob.vercel-storage.com/b.jpg";

const row = (extra: Partial<PlaceRow>): PlaceRow => ({
  alt: null,
  colors: null,
  created_at: "2026-01-02T00:00:00Z",
  description: null,
  height: null,
  id: "p1",
  item_id: null,
  kind: "image",
  label: null,
  lqip: null,
  place: "photo",
  published: true,
  title: null,
  url: URL_A,
  width: null,
  ...extra,
});

const asset = (extra: Partial<LibraryAsset>): LibraryAsset => ({
  alt: null,
  colors: [],
  createdAt: "2026-01-01T00:00:00.000Z",
  description: null,
  height: null,
  kind: "image",
  lqip: null,
  notes: null,
  places: [{ id: "p", kind: "photo", label: "Portraits", published: true }],
  rating: null,
  status: "draft",
  tags: [],
  title: "Untitled",
  updatedAt: null,
  url: URL_A,
  versions: 1,
  width: null,
  ...extra,
});

describe("mergeAssets", () => {
  it("makes one asset of a photo and a collection item with the same file", () => {
    const merged = mergeAssets(
      [
        row({
          created_at: "2026-03-01T00:00:00Z",
          id: "c1",
          item_id: "i1",
          label: "Moodboard",
          place: "collection",
          title: "copy",
          width: 50,
        }),
        row({ label: "Portraits", title: "Alpha" }),
        row({ id: "p2", title: "Bravo", url: URL_B }),
      ],
      [
        {
          notes: null,
          rating: 4,
          status: "approved",
          tags: ["print", "hero"],
          updated_at: "2026-04-01T00:00:00Z",
          url: URL_A,
          versions: "3",
        },
      ]
    );
    expect(merged).toHaveLength(2);
    const [alpha] = merged;
    expect(alpha?.title).toBe("Alpha");
    expect(alpha?.places.map((p) => p.kind)).toEqual(["photo", "collection"]);
    expect(alpha?.width).toBe(50);
    expect(alpha?.createdAt).toBe("2026-01-02T00:00:00.000Z");
    expect(alpha?.tags).toEqual(["hero", "print"]);
    expect(alpha?.versions).toBe(3);
    expect(merged[1]?.status).toBe("draft");
  });

  it("names an untitled file after the file, without the upload suffix", () => {
    const [only] = mergeAssets(
      [
        row({
          url: "https://x.public.blob.vercel-storage.com/shoot-AbCdEfGhIjKlMnOpQrStUv.jpg",
        }),
      ],
      []
    );
    expect(only?.title).toBe("shoot.jpg");
  });
});

describe("filters", () => {
  const library = [
    asset({ rating: 5, status: "approved", tags: ["print"], title: "Dune" }),
    asset({
      createdAt: "2026-02-01T00:00:00.000Z",
      description: "warm amber portrait",
      places: [{ id: "c1", itemId: "i", kind: "collection", label: "Refs" }],
      status: "review",
      title: "Sea",
      url: URL_B,
    }),
  ];

  it("searches every word across title, tags and description", () => {
    expect(matchesSearch(library[1] as LibraryAsset, "amber sea")).toBe(true);
    expect(matchesSearch(library[1] as LibraryAsset, "amber print")).toBe(
      false
    );
  });

  it("combines status, tag, rating, source and collection", () => {
    const run = (over: Partial<typeof EMPTY_FILTERS>) =>
      applyFilters(library, { ...EMPTY_FILTERS, ...over }).map((a) => a.title);
    expect(run({})).toEqual(["Sea", "Dune"]);
    expect(run({ statuses: ["approved", "final"] })).toEqual(["Dune"]);
    expect(run({ tags: ["print"] })).toEqual(["Dune"]);
    expect(run({ minRating: 4 })).toEqual(["Dune"]);
    expect(run({ source: "collection" })).toEqual(["Sea"]);
    expect(run({ collection: "c1" })).toEqual(["Sea"]);
    expect(run({ sort: "rating" })).toEqual(["Dune", "Sea"]);
  });

  it("round-trips through a link, leaving defaults out", () => {
    const filters = cleanFilters({
      minRating: 3,
      q: "amber",
      sort: "title",
      statuses: ["review"],
      tags: ["print"],
    });
    const params = filtersToParams(filters);
    expect(params.toString()).toBe(
      "q=amber&status=review&tag=print&rating=3&sort=title"
    );
    expect(filtersFromParams(params)).toEqual(filters);
    expect(filtersToParams(EMPTY_FILTERS).toString()).toBe("");
    expect(isFiltered(filters)).toBe(true);
    expect(isFiltered({ ...EMPTY_FILTERS, sort: "title" })).toBe(false);
  });

  it("drops anything unknown from stored filters", () => {
    expect(
      cleanFilters({ minRating: 9, sort: "random", statuses: ["nope"] })
    ).toEqual({ ...EMPTY_FILTERS, minRating: 5 });
  });

  it("counts tags, most used first", () => {
    expect(
      tagCounts([asset({ tags: ["a", "b"] }), asset({ tags: ["b"] })])
    ).toEqual([
      ["b", 2],
      ["a", 1],
    ]);
  });
});

describe("changes", () => {
  it("cleans a change and applies it the way the server stores it", () => {
    const change = cleanChange({
      addTags: [" Print ", "q4"],
      rating: 0,
      removeTags: ["old"],
      status: "final",
      unknown: true,
    });
    expect(change).toEqual({
      addTags: ["print", "q4"],
      rating: 0,
      removeTags: ["old"],
      status: "final",
    });
    const next = applyChange(
      asset({ rating: 3, tags: ["old", "keep"] }),
      change
    );
    expect(next.tags).toEqual(["keep", "print", "q4"]);
    expect(next.rating).toBeNull();
    expect(next.status).toBe("final");
  });
});

describe("untitled files", () => {
  it("keeps a name with a stray percent sign instead of failing", () => {
    const [only] = mergeAssets(
      [row({ url: "https://x.public.blob.vercel-storage.com/100%25-%zz.jpg" })],
      []
    );
    expect(only?.title).toBe("100%25-%zz.jpg");
  });
});
