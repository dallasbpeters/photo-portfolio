import { describe, expect, it } from "vitest";
import {
  cleanExpiry,
  cleanPickLimit,
  cleanText,
  downloadName,
  isExpired,
  isGalleryToken,
} from "../../config/gallery";

describe("client gallery settings", () => {
  it("reads a bare date as the end of that day", () => {
    expect(cleanExpiry("2026-12-31")).toBe("2026-12-31T23:59:59.999Z");
    expect(cleanExpiry("2026-12-31T10:00:00Z")).toBe(
      "2026-12-31T10:00:00.000Z"
    );
    expect(cleanExpiry("")).toBeNull();
    expect(cleanExpiry("soon")).toBeNull();
    expect(cleanExpiry(null)).toBeNull();
  });

  it("knows when a link has expired", () => {
    const now = new Date("2026-12-01T00:00:00Z");
    expect(isExpired(null, now)).toBe(false);
    expect(isExpired("2026-12-31T23:59:59.999Z", now)).toBe(false);
    expect(isExpired("2026-11-30T23:59:59.999Z", now)).toBe(true);
  });

  it("takes a favorites limit only as a positive whole number", () => {
    expect(cleanPickLimit(25)).toBe(25);
    expect(cleanPickLimit("25")).toBe(25);
    expect(cleanPickLimit(0)).toBeNull();
    expect(cleanPickLimit(-3)).toBeNull();
    expect(cleanPickLimit(2.5)).toBeNull();
    expect(cleanPickLimit("")).toBeNull();
    expect(cleanPickLimit(null)).toBeNull();
    expect(cleanPickLimit(99_999)).toBe(1000);
  });

  it("drops control characters and cuts to length", () => {
    expect(cleanText("  Hi\u0000 there\nfriend  ", 100)).toBe(
      "Hi there\nfriend"
    );
    expect(cleanText("abcdef", 3)).toBe("abc");
    expect(cleanText(42, 10)).toBe("");
  });

  it("only accepts token-shaped links", () => {
    expect(isGalleryToken("AbCdEfGhIjKlMnOpQrSt-_")).toBe(true);
    expect(isGalleryToken("../etc/passwd")).toBe(false);
    expect(isGalleryToken("short")).toBe(false);
  });
});

describe("downloadName", () => {
  it("uses the title, else the file name, and never repeats", () => {
    const taken = new Set<string>();
    const url = "https://x.public.blob.vercel-storage.com/shoot/IMG_0042.JPG";
    expect(downloadName({ title: null, url }, taken)).toBe("IMG_0042.JPG");
    expect(downloadName({ title: null, url }, taken)).toBe("IMG_0042 (2).JPG");
    expect(downloadName({ title: "First dance", url }, taken)).toBe(
      "First dance.JPG"
    );
    expect(downloadName({ title: "a/b:c", url: "not a url" }, taken)).toBe(
      "a-b-c.jpg"
    );
  });
});
