import { afterEach, expect, it, vi } from "vitest";
import {
  authFetch,
  remotionAuthOrigin,
} from "../../../../../../apps/remotion/viaskai/src/lib/remotionSession";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const redirect = (to: string, status = 307) =>
  new Response(null, { headers: { location: to }, status });

it("signs in at www by default", () => {
  vi.stubEnv("REMOTION_AUTH_ORIGIN", undefined as never);
  expect(remotionAuthOrigin()).toBe("https://www.dallaspeters.com");
});

it("keeps the sign-in key through the site's redirect to www", async () => {
  vi.stubEnv("REMOTION_AUTH_ORIGIN", "https://dallaspeters.com");
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(redirect("https://www.dallaspeters.com/api/auth/me"))
    .mockResolvedValueOnce(Response.json({ id: "u1" }));
  vi.stubGlobal("fetch", fetch);
  const response = await authFetch("/api/auth/me", {
    headers: { Authorization: "Bearer t" },
  });
  expect(await response.json()).toEqual({ id: "u1" });
  expect(String(fetch.mock.calls[1]?.[0])).toBe(
    "https://www.dallaspeters.com/api/auth/me"
  );
  expect(fetch.mock.calls[1]?.[1].headers).toEqual({
    Authorization: "Bearer t",
  });
});

it("keeps a POST on 307 and does not follow a redirect off the site", async () => {
  vi.stubEnv("REMOTION_AUTH_ORIGIN", "https://dallaspeters.com");
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      redirect("https://www.dallaspeters.com/api/auth/login")
    )
    .mockResolvedValueOnce(redirect("https://evil.example/steal"));
  vi.stubGlobal("fetch", fetch);
  const response = await authFetch("/api/auth/login", {
    body: "{}",
    method: "POST",
  });
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fetch.mock.calls[1]?.[1]).toMatchObject({
    body: "{}",
    method: "POST",
  });
  expect(response.status).toBe(307);
});
