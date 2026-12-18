import type { VercelRequest, VercelResponse } from "@vercel/node";
import { afterEach, expect, it, vi } from "vitest";
import { currentIdentityToken } from "../../../api/_lib/requestIdentity.js";

vi.mock("../../../api/_lib/db.js", () => ({ getSql: () => ({}) }));
vi.mock("../../../api/_lib/mcpTools.js", () => ({
  SITE_TOOLS: [
    {
      description: "Says which Vercel identity the tool can see",
      inputSchema: { properties: {}, type: "object" },
      name: "whoami",
      run: () => Promise.resolve({ identity: currentIdentityToken() }),
    },
  ],
}));

const TOKEN = "t".repeat(40);

afterEach(() => {
  vi.unstubAllEnvs();
});

const callWhoami = async (headers: Record<string, string>) => {
  const { default: handler } = await import("../../../api/mcp/[key].js");
  const res = {
    body: undefined as unknown,
    end() {
      return this;
    },
    json(b: unknown) {
      this.body = b;
      return this;
    },
    setHeader: () => undefined,
    status() {
      return this;
    },
  };
  await handler(
    {
      body: {
        id: 1,
        jsonrpc: "2.0",
        method: "tools/call",
        params: { arguments: {}, name: "whoami" },
      },
      headers,
      method: "POST",
      query: { key: TOKEN },
    } as unknown as VercelRequest,
    res as unknown as VercelResponse
  );
  return JSON.stringify(res.body);
};

// look_at_picture failed in production with "No Vercel identity token in
// scope": the endpoint never opened the scope its tools read the token from.
it("gives its tools the request's Vercel identity token", async () => {
  vi.stubEnv("MCP_ACCESS_TOKEN", TOKEN);
  vi.stubEnv("VERCEL_OIDC_TOKEN", "");
  expect(
    await callWhoami({ "x-vercel-oidc-token": "signed-for-this" })
  ).toContain("signed-for-this");
});

it("still answers when the request carries no identity token", async () => {
  vi.stubEnv("MCP_ACCESS_TOKEN", TOKEN);
  vi.stubEnv("VERCEL_OIDC_TOKEN", "");
  const body = await callWhoami({});
  expect(body).toContain("identity");
  expect(body).not.toContain("signed-for-this");
});
