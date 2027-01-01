import { beforeEach, describe, expect, it, vi } from "vitest";
import { EMPTY_KIT } from "../../../config/brandKit";
import {
  cleanGuidePosts,
  type GuidePost,
  withPost,
} from "../../../config/guideSocialPosts";

/**
 * A draft is the owner's alone. Every way a brand leaves the admin is asked
 * here for one, and has to come back without its words, its frame or its
 * picture: the public guide, a client's pages, and a client's own link.
 */

const KIT = "11111111-1111-4111-8111-111111111111";
const TOKEN = "abcdefghijklmnop1234";
const SECRET = "Not announced yet";
const PICTURE = "https://blob.test/draft.png";

const SHOWN: GuidePost = {
  boardId: "b1",
  caption: "Out already",
  frameId: "f-shown",
  platform: "x-post",
};
const DRAFT: GuidePost = {
  boardId: "b1",
  caption: SECRET,
  draft: true,
  frameId: "f-draft",
  platform: "linkedin-post",
};
/** One sent from Covers and since taken off the page: no post names it. */
const LEFT_BEHIND = "f-left";

const frame = (id: string, x: number, config: object = {}) => ({
  config: { designed: true, ...config },
  height: 100,
  id,
  kind: "frame",
  width: 100,
  x,
  y: 0,
});
const layer = (id: string, on: string, x: number, more: object) => ({
  config: { frame: on },
  height: 20,
  id,
  kind: "text",
  width: 20,
  x,
  y: 10,
  ...more,
});

const ITEMS = [
  frame("f-shown", 0, { ownerOnly: true }),
  layer("t-shown", "f-shown", 10, { body: "Hello" }),
  frame("f-draft", 200, { ownerOnly: true }),
  layer("t-draft", "f-draft", 210, { body: SECRET }),
  // Past its frame's edge: still on it.
  layer("i-draft", "f-draft", 900, { body: "", imageUrl: PICTURE }),
  frame(LEFT_BEHIND, 400, { ownerOnly: true }),
  layer("t-left", LEFT_BEHIND, 410, { body: SECRET }),
  frame("f-plain", 600),
];

const store = vi.hoisted(() => ({
  kit: null as unknown,
  sent: [] as { caption: string; frameId: string }[],
  written: [] as { socialPosts: unknown[] }[],
}));
vi.mock("../../../api/_lib/brandKitStore.js", () => ({
  loadKit: () => Promise.resolve(store.kit),
  loadKits: () => Promise.resolve([store.kit]),
  writeKitVersion: (_sql: unknown, _id: string, doc: never) => {
    store.written.push(doc);
    return Promise.resolve();
  },
}));
vi.mock("../../../api/_lib/boardItemsStore.js", () => ({
  loadItems: () => Promise.resolve(ITEMS),
}));
vi.mock("../../../api/_lib/boardDto.js", () => ({
  rowToBoardDto: (board: object, items: unknown[]) => ({ ...board, items }),
  rowToItemDto: (row: unknown) => row,
}));
vi.mock("../../../api/_lib/boardKitPaints.js", () => ({
  usesKitPaints: () => false,
  withKitPaints: (items: unknown) => items,
}));
vi.mock("../../../api/_lib/brandComponents.js", () => ({
  componentsUsedBy: () => Promise.resolve([]),
}));
vi.mock("../../../api/_lib/socialActions.js", () => ({
  kitSlugOf: () => Promise.resolve("acme"),
  socialAction: () =>
    Promise.resolve({ body: { posts: store.sent }, status: 200 }),
}));

const { clientKitOf, publicGuideBoard, publicGuideKit } = await import(
  "../../../api/_lib/publicGuide"
);
const { clientSocial } = await import("../../../api/_lib/socialClient");

/** The board's row, and the kit a client's token opens. */
const sql = (() =>
  Promise.resolve([{ id: "b1", kit_id: KIT, title: "Acme covers" }])) as never;

const byLink = async (input: Record<string, unknown>) =>
  await clientSocial(sql, TOKEN, input, "https://acme.test");

const holdsNoDraft = (answer: unknown) => {
  const said = JSON.stringify(answer);
  for (const secret of [SECRET, "f-draft", LEFT_BEHIND, PICTURE]) {
    expect(said).not.toContain(secret);
  }
};

beforeEach(() => {
  const doc = {
    ...EMPTY_KIT,
    publicGuide: true,
    socialPosts: [SHOWN, DRAFT],
  };
  store.kit = {
    doc,
    id: KIT,
    inherited: [],
    name: "Acme",
    parentId: null,
    resolvedDoc: doc,
  };
  store.sent = [
    { caption: "Out already", frameId: "f-shown" },
    { caption: SECRET, frameId: "f-draft" },
  ];
  store.written = [];
});

describe("a draft", () => {
  it("is not in the public guide, or on a board the guide opens", async () => {
    const kit = await publicGuideKit(sql, KIT);
    expect(kit?.doc.socialPosts).toEqual([SHOWN]);
    holdsNoDraft(kit);
    const board = await publicGuideBoard(sql, KIT, "b1");
    expect(JSON.stringify(board)).toContain("t-shown");
    holdsNoDraft(board);
  });

  it("is not in the brand a signed-in client gets", () => {
    const kit = clientKitOf(store.kit as never);
    expect(kit.doc.socialPosts).toEqual([SHOWN]);
    holdsNoDraft(kit);
  });

  it("is not behind a client's link: the kit, the board, what was sent", async () => {
    const kit = await byLink({ action: "kit" });
    expect(JSON.stringify(kit.body)).toContain("f-shown");
    holdsNoDraft(kit.body);

    const board = await byLink({ action: "board", boardId: "b1" });
    const { items } = board.body as { items: { id: string }[] };
    expect(items.map(({ id }) => id)).toEqual([
      "f-shown",
      "t-shown",
      "f-plain",
    ]);
    holdsNoDraft(board.body);

    const sent = await byLink({ action: "socialPosts" });
    expect(sent.body).toEqual({
      posts: [{ caption: "Out already", frameId: "f-shown" }],
    });
  });

  it("can't be changed by a client's link, nor shown by reconnecting", async () => {
    const asked = await byLink({
      action: "savePost",
      next: { caption: "Mine now" },
      post: DRAFT,
    });
    expect(asked.status).toBe(404);
    expect(
      (await byLink({ action: "saveWords", edits: {}, post: DRAFT })).status
    ).toBe(404);
    expect(store.written).toEqual([]);
  });

  it("is kept when a client saves another post", async () => {
    const saved = await byLink({
      action: "savePost",
      next: { caption: "Out already, again" },
      post: SHOWN,
    });
    expect(saved.status).toBe(200);
    holdsNoDraft(saved.body);
    expect(store.written[0]?.socialPosts).toContainEqual(DRAFT);
  });

  it("closes a board that has nothing else on it", async () => {
    const doc = { ...EMPTY_KIT, publicGuide: true, socialPosts: [DRAFT] };
    store.kit = { ...(store.kit as object), doc, resolvedDoc: doc };
    expect(await publicGuideBoard(sql, KIT, "b1")).toBeNull();
    const board = await byLink({ action: "board", boardId: "b1" });
    expect(board.status).toBe(404);
  });
});

describe("saving a draft", () => {
  it("keeps the mark until it is taken off", () => {
    expect(cleanGuidePosts([DRAFT])).toEqual([DRAFT]);
    expect(cleanGuidePosts([{ ...SHOWN, draft: "yes" }])).toEqual([SHOWN]);
    const [moved] = withPost([DRAFT], DRAFT, { ...DRAFT, caption: "New" });
    expect(moved?.draft).toBe(true);
    const [shown] = withPost([DRAFT], DRAFT, { ...DRAFT, draft: undefined });
    expect(shown).not.toHaveProperty("draft");
  });
});
