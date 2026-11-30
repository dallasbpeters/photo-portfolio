import { describe, expect, it, vi } from "vitest";
import {
  syncAppPassword,
  syncTarget,
} from "../../../api/_lib/reviewAppSync.js";

const pretext = { url: "https://pretext.dallaspeters.com/" };
const reply = (status: number, body: object) =>
  vi.fn(async () => Response.json(body, { status }));

describe("review app password sync", () => {
  it("only targets a known demo app", () => {
    expect(syncTarget(pretext)).toBe(
      "https://pretext.dallaspeters.com/api/sync-password"
    );
    expect(syncTarget({ url: "https://evil.example/" })).toBeNull();
    expect(syncTarget(undefined)).toBeNull();
  });

  it("sends the password with the secret and reports success", async () => {
    const send = reply(200, { updated: 2 });
    await expect(
      syncAppPassword(pretext, "PretextReview!", "shh", send)
    ).resolves.toBe("synced");
    const [url, init] = send.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://pretext.dallaspeters.com/api/sync-password");
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer shh");
    expect(JSON.parse(String(init.body))).toEqual({
      password: "PretextReview!",
    });
  });

  it("reports a refusal or no changed accounts as failed", async () => {
    await expect(
      syncAppPassword(pretext, "pw12", "shh", reply(401, {}))
    ).resolves.toBe("failed");
    await expect(
      syncAppPassword(pretext, "pw12", "shh", reply(200, { updated: 0 }))
    ).resolves.toBe("failed");
  });

  it("does nothing without a secret, a known app or a password", async () => {
    const send = reply(200, { updated: 1 });
    await expect(
      syncAppPassword(pretext, "pw12", undefined, send)
    ).resolves.toBeUndefined();
    await expect(
      syncAppPassword({ url: "https://evil.example/" }, "pw12", "shh", send)
    ).resolves.toBeUndefined();
    await expect(
      syncAppPassword(pretext, "", "shh", send)
    ).resolves.toBeUndefined();
    expect(send).not.toHaveBeenCalled();
  });
});
