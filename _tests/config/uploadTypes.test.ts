import { describe, expect, it } from "vitest";
import {
  pictureTypeOf,
  UPLOAD_ACCEPT,
  uploadRefusalFor,
  uploadTypeOf,
} from "../../config/uploads.js";

/** Which files upload, and what a file turned away is told. */

const file = (name: string, type = "") => ({ name, type });

describe("upload types", () => {
  it("takes every picture type, by its type or, with none, by its name", () => {
    for (const name of [
      "a.jpg",
      "b.JPEG",
      "c.png",
      "d.webp",
      "e.gif",
      "f.avif",
      "g.svg",
      "h.psd",
    ]) {
      expect(() => pictureTypeOf(file(name))).not.toThrow();
    }
    expect(pictureTypeOf(file("photo", "image/jpeg"))).toBe("image/jpeg");
    expect(uploadTypeOf(file("clip.MOV"))).toBe("video/quicktime");
  });

  it("lets the file picker show pictures by their endings as well", () => {
    expect(UPLOAD_ACCEPT).toContain("image/jpeg");
    expect(UPLOAD_ACCEPT).toContain(".jpg");
    expect(UPLOAD_ACCEPT).toContain(".png");
  });

  it("says which file was turned away, and what would work", () => {
    const why = uploadRefusalFor(file("scan.tiff", "image/tiff"));
    expect(why).toContain("scan.tiff");
    expect(why).toContain("TIFF");
    expect(why).toContain("JPG, PNG");
    expect(() => pictureTypeOf(file("scan.tiff", "image/tiff"))).toThrow(
      "scan.tiff"
    );
  });

  it("tells an iPhone photo how to become a JPG", () => {
    expect(uploadRefusalFor(file("IMG_0042.HEIC", "image/heic"))).toContain(
      "Export"
    );
  });
});
