import { describe, expect, it, vi } from "vitest";
import {
  captureMessage,
  captureState,
  parseFacts,
  startCapture,
} from "../../../api/_lib/reviewAgent.js";
import {
  isPrivateBlobUrl,
  isReviewImageUrl,
  plainImageUrl,
  reviewStoreHost,
} from "../../../api/_lib/reviewImages.js";

const line = (...facts: unknown[]) =>
  JSON.stringify({ at: "2026-11-14T00:00:00.000Z", facts });

const SIGNED =
  "https://vejixf4ghhdvejm5.private.blob.vercel-storage.com/screens/a.png?vercel-blob-delegation=x&vercel-blob-signature=y";

describe("parseFacts", () => {
  it("reads facts from event lines and skips progress and transport lines", () => {
    const ndjson = [
      line({ data: {}, type: "turn.started" }),
      JSON.stringify({
        progress: { data: { delta: "hi" }, type: "content.delta" },
      }),
      JSON.stringify({ $eve: "heartbeat" }),
      "not json",
      line({ data: { outcome: "completed" }, type: "turn.settled" }),
    ].join("\n");
    expect(parseFacts(ndjson).map((f) => f.type)).toEqual([
      "turn.started",
      "turn.settled",
    ]);
  });
});

describe("captureState", () => {
  it("is running, with the latest step, until the turn settles", () => {
    const state = captureState(
      parseFacts(
        [
          line({
            data: { capability: { name: "log_in" } },
            type: "call.requested",
          }),
          line({
            data: {
              capability: { name: "browser__open" },
              input: { url: "https://app.example.com/dash" },
            },
            type: "call.requested",
          }),
        ].join("\n")
      )
    );
    expect(state).toEqual({
      phase: "Opening https://app.example.com/dash…",
      state: "running",
    });
  });

  it("counts the screenshots taken so far", () => {
    const shot = line({
      data: { capability: { name: "capture_screen" } },
      type: "call.requested",
    });
    const explore = line({
      data: { capability: { name: "browser__click" } },
      type: "call.requested",
    });
    expect(captureState(parseFacts([shot, shot, explore].join("\n")))).toEqual({
      phase: "Exploring the app… 2 screenshots so far",
      state: "running",
    });
  });

  it("returns the structured result when the turn completes", () => {
    const screens = [
      {
        image: { height: 2000, url: SIGNED, width: 1440 },
        sourceUrl: "https://app.example.com/dash",
        title: "Dashboard",
        viewport: "desktop",
      },
    ];
    const state = captureState([
      {
        data: {
          kind: "result",
          value: {
            checks: [
              {
                observations: [],
                reference: "Fitts's Law",
                status: "pass",
                summary: "Big targets.",
              },
              {
                observations: [],
                reference: "Not a law",
                status: "pass",
                summary: "x",
              },
            ],
            note: "One page.",
            screens,
          },
        },
        type: "content.completed",
      },
      { data: { outcome: "completed" }, type: "turn.settled" },
    ]);
    expect(state).toEqual({
      checks: [
        {
          observations: [],
          reference: "Fitts's Law",
          status: "pass",
          summary: "Big targets.",
        },
      ],
      note: "One page.",
      screens,
      state: "done",
    });
  });

  it("fails with the session's error, even when it is recorded after the turn", () => {
    const state = captureState([
      { data: { outcome: "cancelled" }, type: "turn.settled" },
      {
        data: { error: { message: "Model call failed" } },
        type: "session.ended",
      },
    ]);
    expect(state).toEqual({ error: "Model call failed", state: "failed" });
  });

  it("names the outcome when no reason was recorded", () => {
    const state = captureState([
      { data: { outcome: "cancelled" }, type: "turn.settled" },
    ]);
    expect(state).toEqual({
      error: "The agent stopped (cancelled).",
      state: "failed",
    });
  });

  it("prefers the session error when it is recorded before the turn settles", () => {
    const state = captureState([
      { data: { error: { message: "Bad API key" } }, type: "session.ended" },
      { data: { outcome: "failed" }, type: "turn.settled" },
    ]);
    expect(state).toEqual({ error: "Bad API key", state: "failed" });
  });
});

describe("review images", () => {
  const host = reviewStoreHost("vercel_blob_rw_veJIxF4ghhDvejm5_secret");
  const PLAIN = SIGNED.split("?")[0] ?? "";

  it("reads the private store's host from its token", () => {
    expect(host).toBe("vejixf4ghhdvejm5.private.blob.vercel-storage.com");
    expect(reviewStoreHost("not a token")).toBeNull();
    expect(reviewStoreHost(undefined)).toBeNull();
  });

  it("accepts only https pictures in that one store", () => {
    expect(isReviewImageUrl(SIGNED, host)).toBe(true);
    expect(isReviewImageUrl(PLAIN, host)).toBe(true);
    expect(
      isReviewImageUrl(
        "https://other.private.blob.vercel-storage.com/a.png",
        host
      )
    ).toBe(false);
    expect(isReviewImageUrl("https://evil.example.com/a.png", host)).toBe(
      false
    );
    expect(isReviewImageUrl(SIGNED.replace("https:", "http:"), host)).toBe(
      false
    );
    expect(isReviewImageUrl("not a url", host)).toBe(false);
    expect(isReviewImageUrl(SIGNED, null)).toBe(false);
  });

  it("strips signatures from private pictures only", () => {
    expect(plainImageUrl(SIGNED)).toBe(PLAIN);
    const pub = "https://abc.public.blob.vercel-storage.com/a.png?v=1";
    expect(plainImageUrl(pub)).toBe(pub);
    expect(isPrivateBlobUrl(SIGNED)).toBe(true);
    expect(isPrivateBlobUrl(pub)).toBe(false);
  });
});

describe("captureMessage", () => {
  it("names the login page and asks for every reference, in order", () => {
    const text = captureMessage({
      loginUrl: "https://app.example.com/login",
      pages: 4,
      url: "https://app.example.com",
    });
    expect(text).toContain("validate the app against every audit reference");
    expect(text.indexOf("- Section 1: First Impressions")).toBeLessThan(
      text.indexOf("- Zeigarnik Effect")
    );
    expect(text).toContain("- UX patterns");
    expect(text).toContain("https://app.example.com/login");
    expect(text).toContain("up to 3 more pages");
    expect(text).toContain("at least two levels in");
    expect(text).not.toContain("<brief>");
  });

  it("puts the brief's areas first when the review has one", () => {
    const text = captureMessage({
      brief: "Cover PubMed search and manuscript export.",
      loginUrl: null,
      pages: 15,
      url: "https://app.example.com",
    });
    expect(text).toContain("It is your capture checklist");
    expect(text).toContain(
      "<brief>\nCover PubMed search and manuscript export.\n</brief>"
    );
    // The brief comes before the checks, which still name every reference.
    expect(text.indexOf("<brief>")).toBeLessThan(text.indexOf("Then validate"));
  });
});

describe("startCapture", () => {
  it("sends the login page as client context, defaulting to the start URL", async () => {
    process.env.EVE_AGENT_URL = "https://agent.example.com";
    process.env.EVE_API_TOKEN = "token";
    const bodies: Record<string, unknown>[] = [];
    vi.stubGlobal("fetch", (_url: string, init: RequestInit) => {
      bodies.push(JSON.parse(String(init.body)));
      return Promise.resolve(
        new Response(JSON.stringify({ sessionId: "wrun_1" }), { status: 202 })
      );
    });
    await startCapture({
      loginUrl: "https://auth.example.com/login",
      pages: 2,
      url: "https://app.example.com",
    });
    await startCapture({
      loginUrl: null,
      pages: 2,
      url: "https://app.example.com",
    });
    vi.unstubAllGlobals();
    expect(bodies[0]?.clientContext).toEqual({
      loginUrl: "https://auth.example.com/login",
    });
    expect(bodies[1]?.clientContext).toEqual({
      loginUrl: "https://app.example.com",
    });
  });
});

describe("flowMessage", () => {
  it("keeps the agent to the one flow it was given", async () => {
    const { flowMessage } = await import("../../../api/_lib/reviewAgent.js");
    const message = flowMessage({
      flow: "Begin a Reviewer Response on GLM-trial",
      loginUrl: "https://pretext.viask.ai/login",
      pages: 15,
      url: "https://pretext.viask.ai/manuscripts",
    });
    expect(message).toContain("Capture ONE user flow");
    expect(message).toContain(
      "<flow>\nBegin a Reviewer Response on GLM-trial\n</flow>"
    );
    expect(message).toContain("at most 15 screens");
    expect(message).toContain("Return `checks` as an empty list.");
  });
});
