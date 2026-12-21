import { describe, expect, it } from "vitest";
import { EMPTY_KIT, sanitizeKitDoc } from "../../config/brandKit";
import { inheritedParts, resolveKitDoc } from "../../config/brandKitInherit";
import { cleanKitFilm } from "../../config/kitFilm";

const FILM = "https://blob.example.com/boards/clips/brand-film.mp4";

describe("kit film", () => {
  it("keeps a web link and its trimmed name", () => {
    expect(cleanKitFilm({ label: " Brand film ", url: FILM })).toEqual({
      label: "Brand film",
      url: FILM,
    });
  });

  it("drops anything that is not a web link", () => {
    expect(cleanKitFilm({ url: "javascript:alert(1)" })).toBeNull();
    expect(cleanKitFilm({ url: "" })).toBeNull();
    expect(cleanKitFilm(null)).toBeNull();
  });

  it("reads as none on a kit saved before films", () => {
    expect(sanitizeKitDoc({}).film).toBeNull();
    expect(sanitizeKitDoc({ film: { url: FILM } }).film?.url).toBe(FILM);
  });

  it("is inherited by a sub-brand without its own", () => {
    const parent = { ...EMPTY_KIT, film: { label: "Parent", url: FILM } };
    expect(resolveKitDoc(EMPTY_KIT, parent).film?.label).toBe("Parent");
    expect(inheritedParts(EMPTY_KIT, parent)).toContain("film");
    const own = { ...EMPTY_KIT, film: { label: "Own", url: FILM } };
    expect(resolveKitDoc(own, parent).film?.label).toBe("Own");
  });
});
