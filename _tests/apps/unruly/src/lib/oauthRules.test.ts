import { describe, expect, it } from "vitest";
import {
  base64url,
  hashOf,
  newSecret,
  pkceMatches,
  redirectAllowed,
  redirectMatches,
} from "../../../../../apps/unruly/src/lib/oauthRules";

const SECRET_SHAPE = /^[A-Za-z0-9_-]{43}$/;

describe("redirectAllowed", () => {
  it("takes https and loopback http only", () => {
    expect(redirectAllowed("https://claude.ai/api/mcp/auth_callback")).toBe(
      true
    );
    expect(redirectAllowed("http://localhost:6274/callback")).toBe(true);
    expect(redirectAllowed("http://127.0.0.1:33418/cb")).toBe(true);
    expect(redirectAllowed("http://evil.example/cb")).toBe(false);
    expect(redirectAllowed("javascript:alert(1)")).toBe(false);
    expect(redirectAllowed("https://claude.ai/cb#frag")).toBe(false);
    expect(redirectAllowed("not a url")).toBe(false);
  });
});

describe("redirectMatches", () => {
  const registered = [
    "https://claude.ai/api/mcp/auth_callback",
    "http://127.0.0.1:1234/callback",
  ];

  it("matches a registered address exactly", () => {
    expect(
      redirectMatches("https://claude.ai/api/mcp/auth_callback", registered)
    ).toBe(true);
    expect(
      redirectMatches("https://claude.ai/api/mcp/auth_callback/x", registered)
    ).toBe(false);
    expect(
      redirectMatches(
        "https://claude.ai.evil.example/api/mcp/auth_callback",
        registered
      )
    ).toBe(false);
  });

  it("lets a loopback address change port, not host or path", () => {
    expect(redirectMatches("http://127.0.0.1:9999/callback", registered)).toBe(
      true
    );
    expect(redirectMatches("http://127.0.0.1:9999/other", registered)).toBe(
      false
    );
    expect(redirectMatches("http://localhost:9999/callback", registered)).toBe(
      false
    );
  });
});

describe("pkceMatches", () => {
  it("accepts the verifier whose SHA-256 is the challenge", async () => {
    // RFC 7636, appendix B.
    const verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
    const challenge = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";
    expect(await pkceMatches(verifier, challenge)).toBe(true);
    expect(await pkceMatches(`${verifier}x`, challenge)).toBe(false);
  });

  it("refuses a verifier that is too short", async () => {
    const short = "abc";
    expect(await pkceMatches(short, await hashOf(short))).toBe(false);
  });
});

describe("secrets", () => {
  it("are 43 base64url characters, each one new", () => {
    const a = newSecret();
    expect(a).toMatch(SECRET_SHAPE);
    expect(newSecret()).not.toBe(a);
  });

  it("base64url has no padding or + /", () => {
    expect(base64url(new Uint8Array([251, 255, 254]))).toBe("-__-");
  });
});
