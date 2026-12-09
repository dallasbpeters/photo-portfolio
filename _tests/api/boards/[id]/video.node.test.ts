import { beforeEach, expect, it, vi } from "vitest";

/** A social post's clip: collected into the store, no board written. */

const state = vi.hoisted(() => ({ boardWrites: 0, payload: {} as unknown }));

vi.mock("../../../../api/_lib/auth.js", () => ({
  getBearerUser: () => ({ userId: "u1" }),
}));
vi.mock("../../../../api/_lib/cors.js", () => ({ handleCors: () => false }));
vi.mock("../../../../api/_lib/db.js", () => ({ getSql: () => null }));
vi.mock("../../../../api/_lib/boardResult.js", () => ({
  sendBoardResultError: () => undefined,
  updateBoardResult: () => {
    state.boardWrites += 1;
    return Promise.resolve({});
  },
}));
vi.mock("../../../../api/_lib/falQueue.js", async (actual) => ({
  ...(await actual<object>()),
  collectFromQueue: () => Promise.resolve(state.payload),
}));
vi.mock("../../../../api/_lib/persistGenerated.js", () => ({
  persistGenerated: (url: string) =>
    Promise.resolve(`https://blob.test/${url}`),
}));

const { default: handler } = await import("../../../../api/boards/[id]/video");

const call = async (body: Record<string, unknown>) => {
  let status = 0;
  let json: unknown = null;
  const res = {
    json: (value: unknown) => {
      json = value;
      return res;
    },
    status: (code: number) => {
      status = code;
      return res;
    },
  };
  await handler(
    {
      body,
      headers: { authorization: "Bearer t" },
      method: "POST",
      query: { id: "b1" },
    } as never,
    res as never
  );
  return { json, status };
};

beforeEach(() => {
  process.env.FAL_API_KEY = "k";
  state.boardWrites = 0;
});

it("hands back the stored clip without writing to the board", async () => {
  state.payload = { video: { url: "clip.mp4" } };
  const out = await call({ action: "collect-clip", responseUrl: "https://q" });
  expect(out).toEqual({
    json: { url: "https://blob.test/clip.mp4" },
    status: 200,
  });
  expect(state.boardWrites).toBe(0);
});

it("says so when the finished job carries no clip", async () => {
  state.payload = {};
  const out = await call({ action: "collect-clip", responseUrl: "https://q" });
  expect(out.status).toBe(502);
});

it("needs the receipt", async () => {
  const out = await call({ action: "collect-clip" });
  expect(out.status).toBe(400);
});
