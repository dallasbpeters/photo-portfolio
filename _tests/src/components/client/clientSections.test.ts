import { describe, expect, it } from "vitest";
import type { ClientHome } from "../../../../config/clientBrand";
import {
  resolveLocation,
  sectionsOf,
} from "../../../../src/components/client/clientSections";

/** Links a client kept before the area was rearranged must still land. */

const brand = {
  decks: [],
  id: "k1",
  name: "Acme",
} as unknown as ClientHome["brands"][number];
const home = { brands: [brand], recipes: 0 } as ClientHome;
const all = sectionsOf(home, brand);
const at = (query: string, sections = all) =>
  resolveLocation(new URLSearchParams(query), sections);

describe("the sections a client is offered", () => {
  it("offers logo selection and deliverables only with a brand", () => {
    expect(all).toEqual([
      "overview",
      "library",
      "logo-selection",
      "create",
      "deliverables",
    ]);
    expect(sectionsOf({ brands: [], recipes: 0 }, undefined)).toEqual([
      "overview",
      "library",
    ]);
    expect(sectionsOf({ brands: [], recipes: 2 }, undefined)).toEqual([
      "overview",
      "library",
      "create",
    ]);
  });
});

describe("where an address lands", () => {
  it.each(["slides", "social", "stationery"])(
    "opens an old %s link on that deliverable",
    (name) => {
      expect(at(`section=${name}`)).toMatchObject({
        deliverable: name,
        section: "deliverables",
      });
    }
  );

  it("opens old brand and files links on overview and the library", () => {
    expect(at("section=brand").section).toBe("overview");
    expect(at("section=files")).toMatchObject({
      libraryView: "browse",
      section: "library",
    });
  });

  it("opens an old library link on the approval board", () => {
    expect(at("section=library")).toMatchObject({
      libraryView: "review",
      section: "library",
    });
    expect(at("section=library&libraryView=browse").libraryView).toBe("browse");
  });

  it("falls back to overview for a section that is not offered", () => {
    expect(at("section=nope").section).toBe("overview");
    expect(at("section=logo-selection", ["overview", "library"]).section).toBe(
      "overview"
    );
    expect(at("section=stationery", ["overview", "library"]).section).toBe(
      "overview"
    );
    expect(at("").section).toBe("overview");
  });

  it("opens on the recipes of a client who has no brand", () => {
    const recipesOnly = sectionsOf({ brands: [], recipes: 1 }, undefined);
    expect(at("", recipesOnly).section).toBe("create");
    expect(at("section=library", recipesOnly).section).toBe("library");
    expect(at("section=nope", recipesOnly).section).toBe("create");
  });
});
