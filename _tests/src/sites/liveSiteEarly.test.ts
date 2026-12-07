import { afterEach, expect, it, vi } from "vitest";
import {
  liveSiteResponse,
  startLiveSite,
} from "../../../src/sites/liveSiteEarly";

afterEach(() => {
  vi.restoreAllMocks();
});

it("asks for a live page's data as the app starts, and hands that request on", async () => {
  const fetched = vi
    .spyOn(window, "fetch")
    .mockResolvedValue(new Response("{}"));
  startLiveSite("/s/viaskai-landing-page");
  expect(fetched).toHaveBeenCalledTimes(1);
  expect(String(fetched.mock.calls[0]?.[0])).toContain(
    "site=viaskai-landing-page"
  );
  // The page takes the request already made, rather than making another.
  await liveSiteResponse("viaskai-landing-page", "");
  expect(fetched).toHaveBeenCalledTimes(1);
  // A second visit asks again.
  await liveSiteResponse("viaskai-landing-page", "");
  expect(fetched).toHaveBeenCalledTimes(2);
});

it("does nothing on any other address", () => {
  const fetched = vi
    .spyOn(window, "fetch")
    .mockResolvedValue(new Response("{}"));
  startLiveSite("/admin/boards");
  expect(fetched).not.toHaveBeenCalled();
});
