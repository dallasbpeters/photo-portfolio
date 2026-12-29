import { afterEach, describe, expect, it, vi } from "vitest";
import {
  authorizeUrl,
  boardPins,
  listBoards,
} from "../../../api/_lib/pinterestAccount";

const answer = (body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));

afterEach(() => {
  vi.restoreAllMocks();
});

describe("authorizeUrl", () => {
  it("asks to read boards and pins, secret ones too", () => {
    const url = new URL(authorizeUrl("abc.def"));
    expect(url.origin + url.pathname).toBe("https://www.pinterest.com/oauth/");
    expect(url.searchParams.get("response_type")).toBe("code");
    expect(url.searchParams.get("state")).toBe("abc.def");
    expect(url.searchParams.get("scope")?.split(",")).toEqual(
      expect.arrayContaining(["boards:read_secret", "pins:read_secret"])
    );
  });
});

describe("listBoards", () => {
  it("follows the bookmark to the last page", async () => {
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockImplementationOnce(() =>
        answer({
          bookmark: "next",
          items: [{ id: "1", name: "Fast Bikes", pin_count: 9 }],
        })
      )
      .mockImplementationOnce(() =>
        answer({
          bookmark: null,
          items: [
            {
              id: "2",
              media: { image_cover_url: "https://i.pinimg.com/c.jpg" },
              name: "Logos",
              privacy: "SECRET",
            },
          ],
        })
      );
    const boards = await listBoards("pina_x");
    expect(boards).toEqual([
      { cover: null, id: "1", name: "Fast Bikes", pinCount: 9, secret: false },
      {
        cover: "https://i.pinimg.com/c.jpg",
        id: "2",
        name: "Logos",
        pinCount: 0,
        secret: true,
      },
    ]);
    expect(String(fetch.mock.calls[1][0])).toContain("bookmark=next");
  });
});

describe("boardPins", () => {
  it("takes the biggest picture, a small one for the grid, and drops videos without one", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementationOnce(() =>
      answer({
        bookmark: "b2",
        items: [
          {
            alt_text: "A red bike",
            id: "77",
            media: {
              images: {
                "400x300": {
                  height: 300,
                  url: "https://i.pinimg.com/s.jpg",
                  width: 400,
                },
                "1200x": {
                  height: 1500,
                  url: "https://i.pinimg.com/big.jpg",
                  width: 1200,
                },
              },
            },
          },
          { id: "78", media: { media_type: "video" } },
        ],
      })
    );
    expect(await boardPins("pina_x", "123", null)).toEqual({
      bookmark: "b2",
      pins: [
        {
          altText: "A red bike",
          creditName: null,
          creditUrl: "https://www.pinterest.com/pin/77/",
          imageUrl: "https://i.pinimg.com/big.jpg",
          thumbUrl: "https://i.pinimg.com/s.jpg",
        },
      ],
    });
  });
});
