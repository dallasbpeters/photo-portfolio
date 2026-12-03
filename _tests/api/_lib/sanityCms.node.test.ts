import { expect, it, vi } from "vitest";
import {
  loadSanityCms,
  sanityConfig,
  sanityQueryUrl,
} from "../../../api/_lib/sanityCms.js";

it("is off until a project id is set", () => {
  expect(sanityConfig({})).toBeNull();
  expect(
    sanityConfig({ SANITY_PROJECT_ID: "6bd3kvum", SANITY_TYPES: "post, bad!" })
  ).toMatchObject({
    dataset: "production",
    projectId: "6bd3kvum",
    types: ["post"],
  });
});

it("reads public data from the CDN and private data from the API", () => {
  const open = sanityConfig({ SANITY_PROJECT_ID: "abc" });
  const closed = sanityConfig({
    SANITY_API_READ_TOKEN: "t",
    SANITY_PROJECT_ID: "abc",
    SANITY_TYPES: "post",
  });
  if (!(open && closed)) {
    throw new Error("no config");
  }
  expect(sanityQueryUrl(open)).toContain("https://abc.apicdn.sanity.io/");
  const url = new URL(sanityQueryUrl(closed));
  expect(url.host).toBe("abc.api.sanity.io");
  expect(url.searchParams.get("$types")).toBe('["post"]');
  expect(url.searchParams.get("perspective")).toBe("published");
});

it("turns the query result into CMS content", async () => {
  const doFetch = vi.fn(async () =>
    Response.json({
      result: [{ _id: "p1", _type: "post", title: "Hello" }],
    })
  );
  const config = sanityConfig({ SANITY_PROJECT_ID: "abc" });
  const content = await loadSanityCms(doFetch as typeof fetch, config);
  expect(content?.collections.map((c) => c.id)).toEqual(["sanity:post"]);
  expect(content?.items.map((i) => i.title)).toEqual(["Hello"]);
});

it("leaves Sanity out, rather than failing, when it cannot be reached", async () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
  const doFetch = vi.fn(async () => new Response("no", { status: 500 }));
  const config = sanityConfig({ SANITY_PROJECT_ID: "abc" });
  expect(await loadSanityCms(doFetch as typeof fetch, config)).toBeNull();
  error.mockRestore();
});
