import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET } from "../../../../../../../apps/remotion/viaskai/src/app/videos/route";
import { allRenders } from "../../../../../../../apps/remotion/viaskai/src/lib/renders";

vi.mock("../../../../../../../apps/remotion/viaskai/src/lib/renders", () => ({
  allRenders: vi.fn(),
}));

const askFromAnotherSite = () =>
  GET(
    new Request("https://films.example/videos", {
      headers: { Origin: "https://site.example" },
    })
  );

beforeEach(() => {
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "test-token");
  vi.mocked(allRenders).mockResolvedValue([]);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

it("lets a page on any site read the list", async () => {
  const response = await askFromAnotherSite();
  expect(response.status).toBe(200);
  expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  const { missing, videos } = await response.json();
  expect(missing).toBe(12);
  expect(videos).toContainEqual({
    rendered: null,
    url: "https://films.example/videos/medical-writing-16x9.mp4",
  });
});

it("lets a page on any site read why the list is missing", async () => {
  vi.mocked(allRenders).mockRejectedValue(new Error("The store is down"));
  const failed = await askFromAnotherSite();
  expect(failed.status).toBe(502);
  expect(failed.headers.get("Access-Control-Allow-Origin")).toBe("*");

  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
  const notConnected = await askFromAnotherSite();
  expect(notConnected.status).toBe(503);
  expect(notConnected.headers.get("Access-Control-Allow-Origin")).toBe("*");
});
