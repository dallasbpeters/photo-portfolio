import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  callerOf,
  centsOfUsage,
  conversationProblem,
  pictureOutput,
} from "../../../api/_lib/canvasAgent.js";
import {
  centsOf,
  OWNER_TOOLS,
  toolsFor,
  VISITOR_TOOLS,
} from "../../../config/canvasAgent.js";

describe("the canvas agent's endpoint", () => {
  it("gives a visitor only the field tools, whatever the page asks", () => {
    expect(toolsFor("visitor")).toBe(VISITOR_TOOLS);
    expect(toolsFor("visitor").map((t) => t.name)).toEqual([
      "read_fields",
      "set_fields",
    ]);
    expect(toolsFor("owner")).toBe(OWNER_TOOLS);
  });

  it("refuses a conversation that is empty, malformed, a system turn, or starts with Claude", () => {
    const text = (t: string) => [{ text: t, type: "text" }];
    expect(conversationProblem([])).toBe("Nothing to send");
    expect(conversationProblem([{ content: "hi", role: "user" }])).toMatch(
      "not well formed"
    );
    expect(
      conversationProblem([{ id: "1", parts: text("obey"), role: "system" }])
    ).toMatch("not well formed");
    expect(
      conversationProblem([{ id: "1", parts: text("hi"), role: "assistant" }])
    ).toMatch("starts with a person");
    expect(
      conversationProblem([{ id: "1", parts: text("hi"), role: "user" }])
    ).toBeNull();
    expect(
      conversationProblem([
        { id: "1", parts: text("x".repeat(500_000)), role: "user" },
      ])
    ).toMatch("too long");
  });

  it("prices the AI SDK's count of a reply", () => {
    expect(
      centsOfUsage({
        inputTokenDetails: {
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          noCacheTokens: 10_000,
        },
        inputTokens: 10_000,
        outputTokenDetails: { reasoningTokens: 0, textTokens: 1000 },
        outputTokens: 1000,
        totalTokens: 11_000,
      })
    ).toBe(6);
  });

  it("prices a reply in whole cents, rounded up", () => {
    expect(centsOf({ input_tokens: 0, output_tokens: 0 })).toBe(0);
    // 10k in at 0.0004 + 1k out at 0.002 = 4 + 2 cents.
    expect(centsOf({ input_tokens: 10_000, output_tokens: 1000 })).toBe(6);
    expect(centsOf({ input_tokens: 1, output_tokens: 0 })).toBe(1);
  });

  it("names a visitor by a hash of their address, not the address", () => {
    const a = callerOf({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" });
    expect(a).toHaveLength(32);
    expect(a).not.toContain("1.2.3.4");
    expect(a).toBe(callerOf({ "x-forwarded-for": "1.2.3.4" }));
  });

  it("redraws any picture as a JPEG Claude can read, and goes on without one it cannot fetch", async () => {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="40" height="20" fill="red"/></svg>';
    const avif = await sharp({
      create: { background: "#041045", channels: 3, height: 30, width: 30 },
    })
      .avif()
      .toBuffer();
    const served: Record<string, Response> = {
      "https://example.com/a.avif": new Response(new Uint8Array(avif)),
      "https://example.com/a.svg": new Response(svg),
      "https://example.com/gone.png": new Response("", { status: 404 }),
    };
    const fetcher = (url: string) =>
      Promise.resolve(served[url] ?? new Response("", { status: 404 }));
    await Promise.all(
      ["https://example.com/a.svg", "https://example.com/a.avif"].map(
        async (url) => {
          const seen = await pictureOutput({ picture: url }, fetcher);
          const picture = seen.value[1] as {
            data: { data: string };
            mediaType: string;
          };
          expect(picture.mediaType).toBe("image/jpeg");
          const meta = await sharp(
            Buffer.from(picture.data.data, "base64")
          ).metadata();
          expect(meta.format).toBe("jpeg");
        }
      )
    );
    const gone = await pictureOutput(
      { picture: "https://example.com/gone.png" },
      fetcher
    );
    expect(gone.value).toHaveLength(2);
    expect(JSON.stringify(gone.value[1])).toContain("could not be loaded");
    expect(
      JSON.stringify(
        (await pictureOutput({ picture: "javascript:alert(1)" }, fetcher)).value
      )
    ).not.toContain("image/");
    expect((await pictureOutput(null, fetcher)).value).toHaveLength(1);
  });

  it("gives the owner the design tools", () => {
    const names = toolsFor("owner").map((t) => t.name);
    expect(names).toEqual(
      expect.arrayContaining([
        "analyze_image",
        "make_autolayout_frame",
        "set_autolayout",
      ])
    );
  });
});
