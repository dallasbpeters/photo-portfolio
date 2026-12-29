import { beforeEach, expect, it, vi } from "vitest";

/**
 * An edited SVG saved onto an item that already has a result: the edit
 * becomes the picture the item shows, not only a line in its history.
 */

const state = vi.hoisted(() => ({
  next: null as unknown,
  previous: null as unknown,
}));

const EDITED = "https://abc123.public.blob.vercel-storage.com/edit.svg";

vi.mock("../../../../api/_lib/auth.js", () => ({
  getBearerUser: () => ({ userId: "u1" }),
  getSessionUser: () => null,
}));
vi.mock("../../../../api/_lib/cors.js", () => ({ handleCors: () => false }));
vi.mock("../../../../api/_lib/boardAccess.js", () => ({
  boardRoleFor: () => Promise.resolve(null),
}));
vi.mock("../../../../api/_lib/db.js", () => ({
  getSql: () => () => Promise.resolve([{ result: state.previous }]),
}));
vi.mock("../../../../api/_lib/svgEdit.js", () => ({
  readEdit: () =>
    Promise.resolve({
      svg: '<svg width="20" height="10"></svg>',
      url: EDITED,
    }),
}));
vi.mock("../../../../api/_lib/boardResult.js", () => ({
  updateBoardResult: (
    _sql: unknown,
    _board: string,
    _item: string,
    change: (previous: unknown) => unknown
  ) => {
    state.next = change(state.previous);
    return Promise.resolve(state.next);
  },
}));

const { default: handler } = await import("../../../../api/boards/[id]/svg");

const call = async () => {
  let status = 0;
  const res = {
    json: () => res,
    status: (code: number) => {
      status = code;
      return res;
    },
  };
  await handler(
    {
      body: { itemId: "i1", url: EDITED },
      headers: { authorization: "Bearer t" },
      method: "POST",
      query: { id: "b1" },
    } as never,
    res as never
  );
  return status;
};

beforeEach(() => {
  state.next = null;
  state.previous = {
    history: [{ url: "https://old.test/a.svg" }],
    url: "https://old.test/a.svg",
  };
});

it("shows the edit, and keeps the original in the history", async () => {
  expect(await call()).toBe(200);
  const next = state.next as {
    history: { url: string }[];
    url: string;
  };
  expect(next.url).toBe(EDITED);
  expect(next.history.map((h) => h.url)).toEqual([
    "https://old.test/a.svg",
    EDITED,
  ]);
});
