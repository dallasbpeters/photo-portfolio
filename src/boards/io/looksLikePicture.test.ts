import { expect, it } from "vitest";
import { looksLikePicture } from "./looksLikePicture";

it("knows a stored file or a picture address from a web page", () => {
  expect(
    looksLikePicture("https://abc.public.blob.vercel-storage.com/a/b-1")
  ).toBe(true);
  expect(looksLikePicture("https://example.com/shot.PNG?w=2")).toBe(true);
  expect(looksLikePicture("data:image/png;base64,AAAA")).toBe(true);
  expect(
    looksLikePicture(
      "https://linear.app/rolemodelsoftware/issue/RMS-193/seo-optimization"
    )
  ).toBe(false);
  expect(looksLikePicture(null)).toBe(false);
});
