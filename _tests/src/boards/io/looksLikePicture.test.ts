import { expect, it } from "vitest";
import {
  isPictureAt,
  looksLikePicture,
} from "../../../../src/boards/io/looksLikePicture";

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

it("loads a pasted link to see whether it is a picture", async () => {
  // A page (the test server's own) is not; a picture without an extension
  // in its address is.
  expect(await isPictureAt(`${location.origin}/`)).toBe(false);
  expect(await isPictureAt(`${location.origin}/500.png?v=1`)).toBe(true);
});
