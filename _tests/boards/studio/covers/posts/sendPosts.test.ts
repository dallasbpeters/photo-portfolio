import { beforeEach, describe, expect, it, vi } from "vitest";
import { printSpecFor } from "../../../../../boards/creative/exportPrint";
import type { MadeCover } from "../../../../../boards/studio/covers/madeCovers";
import {
  coverFrame,
  cutOff,
} from "../../../../../boards/studio/covers/posts/coverFrames";
import {
  coversBoardTitle,
  sendPosts,
} from "../../../../../boards/studio/covers/posts/sendPosts";
import {
  COVER_TEMPLATES,
  type CoverTemplate,
  coverTemplate,
} from "../../../../../config/coverTemplates";
import type { GuidePost } from "../../../../../config/guideSocialPosts";
import { boardsApi } from "../../../../../services/portfolioService";
import type { Board, BoardItem } from "../../../../../types";

const posts = vi.hoisted(() => ({
  kept: [] as GuidePost[],
}));
vi.mock(
  "../../../../../components/socialPosts/socialPostEdits",
  async (original) => ({
    ...(await original<object>()),
    saveSocialPosts: (_id: string, edit: (all: GuidePost[]) => GuidePost[]) => {
      posts.kept = edit(posts.kept);
      return Promise.resolve();
    },
  })
);

const KIT = { id: "k1", name: "Acme" };
const COVER = {
  asked: "A door",
  height: 1440,
  size: "cover",
  url: "https://blob.test/door.png",
  width: 2560,
} as MadeCover;

const sizeOf = (id: string) => coverTemplate(id) as CoverTemplate;
const made = (id: string) =>
  coverFrame(COVER, sizeOf(id), { brand: null, url: COVER.url });

const OLD = {
  height: 500,
  id: "old",
  kind: "text",
  width: 300,
  x: 0,
  y: 100,
  z: 7,
} as BoardItem;

let board: Board;

beforeEach(() => {
  posts.kept = [];
  board = {
    id: "b1",
    items: [OLD],
    title: coversBoardTitle("Acme"),
    updatedAt: "2027-01-01T00:00:00.000Z",
    wires: [],
  } as unknown as Board;
  vi.spyOn(boardsApi, "list").mockResolvedValue([board]);
  vi.spyOn(boardsApi, "get").mockResolvedValue(board);
  vi.spyOn(boardsApi, "create").mockResolvedValue({ ...board, items: [] });
  vi.spyOn(boardsApi, "update").mockResolvedValue(board);
});

const written = (): BoardItem[] =>
  vi.mocked(boardsApi.update).mock.lastCall?.[1].items ?? [];

describe("sendPosts", () => {
  it("makes drafts, each on a frame at its network's own size", async () => {
    await sendPosts(KIT, [
      { kind: "instagram-post", ...made("ig-square") },
      { kind: "instagram-story", ...made("ig-story") },
    ]);
    expect(posts.kept).toHaveLength(2);
    expect(posts.kept.every((post) => post.draft === true)).toBe(true);
    const frames = written().filter((item) => item.kind === "frame");
    expect(frames.map(({ height, width }) => [width, height])).toEqual([
      [1080, 1080],
      [1080, 1920],
    ]);
    expect(posts.kept.map(({ frameId }) => frameId)).toEqual(
      frames.map(({ id }) => id)
    );
  });

  it("marks every frame as the owner's, and holds its picture to it", async () => {
    await sendPosts(KIT, [{ kind: "x-post", ...made("x-post") }]);
    const [frame, picture] = written().slice(1);
    expect(frame?.config?.ownerOnly).toBe(true);
    expect(picture?.config?.frame).toBe(frame?.id);
    expect(picture?.imageUrl).toBe(COVER.url);
  });

  it("goes under what is on the board, and touches none of it", async () => {
    await sendPosts(KIT, [{ kind: "instagram-post", ...made("ig-square") }]);
    const [first, ...added] = written();
    expect(first).toEqual(OLD);
    for (const item of added) {
      expect(item.y).toBeGreaterThan(OLD.y + OLD.height);
      expect(item.z).toBeGreaterThan(OLD.z);
    }
    expect(boardsApi.create).not.toHaveBeenCalled();
  });

  it("starts a board for a brand that has none", async () => {
    vi.mocked(boardsApi.list).mockResolvedValue([]);
    await sendPosts(KIT, [{ kind: "instagram-post", ...made("ig-square") }]);
    expect(boardsApi.create).toHaveBeenCalledWith("Acme covers, posts");
  });
});

describe("cutOff", () => {
  it("is how much of a picture a shape leaves out, none for a pattern", () => {
    expect(cutOff(COVER, { h: 1080, w: 1920 })).toBeCloseTo(0);
    expect(cutOff(COVER, { h: 1, w: 1 })).toBeCloseTo(0.4375);
    const pattern = { ...COVER, pattern: {} } as unknown as MadeCover;
    expect(cutOff(pattern, { h: 1, w: 1 })).toBe(0);
  });
});

describe("coverFrame", () => {
  it("is cut by the print PDF to the inches its size says", () => {
    for (const size of COVER_TEMPLATES) {
      if (size.inches) {
        const { heightIn, widthIn } = printSpecFor(made(size.id).frame);
        expect(heightIn, size.label).toBeCloseTo(size.inches.h, 1);
        expect(widthIn, size.label).toBeCloseTo(size.inches.w, 1);
      }
    }
  });
});
