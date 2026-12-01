import { expect, it } from "vitest";
import { visionReadable } from "../../../api/_lib/claudeVision";

const BLOB = "https://x.public.blob.vercel-storage.com/brand-kits/references";

it("leaves out pictures Claude can't read, and keeps the rest", () => {
  expect(visionReadable(`${BLOB}/Brain%20Pastel%20Glyph-wSVo.svg`)).toBe(false);
  expect(visionReadable(`${BLOB}/photo.AVIF`)).toBe(false);
  expect(visionReadable(`${BLOB}/scan.heic`)).toBe(false);
  expect(visionReadable(`${BLOB}/photo.jpg`)).toBe(true);
  expect(visionReadable(`${BLOB}/photo.webp?download=1`)).toBe(true);
  // An address without an extension is sent: most of fal's are like that.
  expect(visionReadable("https://fal.media/files/abc123")).toBe(true);
});
