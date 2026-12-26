import { describe, expect, it } from "vitest";
import {
  EMPTY_KIT,
  type LogoEntry,
  sanitizeKitDoc,
} from "../../config/brandKit";
import {
  chosenLogo,
  logoFor,
  logoUrlFor,
  toggleChosen,
} from "../../config/logoSet";

const logo = (label: string, extra: Partial<LogoEntry> = {}): LogoEntry => ({
  clearSpace: 0.5,
  label,
  minWidth: 96,
  rules: "",
  url: `https://example.com/${label.replace(/\W+/g, "-")}.svg`,
  ...extra,
});

describe("the chosen logo", () => {
  it("is used on its ground, ahead of the name guesses", () => {
    const logos = [
      logo("Primary"),
      logo("White reverse"),
      logo("Stacked", { chosenFor: "light" }),
      logo("Mono", { chosenFor: "dark" }),
    ];
    expect(logoFor(logos, "light")?.label).toBe("Stacked");
    expect(logoFor(logos, "dark")?.label).toBe("Mono");
  });

  it("falls back to the names when nothing is chosen", () => {
    const logos = [logo("White reverse"), logo("Primary")];
    expect(chosenLogo(logos, "light")).toBeNull();
    expect(logoFor(logos, "light")?.label).toBe("Primary");
    expect(logoFor(logos, "dark")?.label).toBe("White reverse");
  });

  it("puts the light logo on dark when there is no dark one", () => {
    const logos = [logo("Primary")];
    expect(logoFor(logos, "dark")).toBeNull();
    expect(logoUrlFor(logos, "dark")).toBe(logos[0].url);
  });
});

describe("choosing", () => {
  it("moves the choice to the new logo, and one logo can hold both", () => {
    let logos = [logo("A", { chosenFor: "light" }), logo("B")];
    logos = toggleChosen(logos, 1, "light");
    expect(logos.map((l) => l.chosenFor)).toEqual([undefined, "light"]);
    logos = toggleChosen(logos, 1, "dark");
    expect(logos[1].chosenFor).toBe("both");
    logos = toggleChosen(logos, 1, "light");
    expect(logos[1].chosenFor).toBe("dark");
  });

  it("is kept through a save, with one logo per ground", () => {
    const doc = sanitizeKitDoc({
      ...EMPTY_KIT,
      logos: [
        logo("A", { chosenFor: "both" }),
        logo("B", { chosenFor: "light" }),
        logo("C", { chosenFor: "nonsense" as never }),
      ],
    });
    expect(doc.logos.map((l) => l.chosenFor)).toEqual([
      "both",
      undefined,
      undefined,
    ]);
  });

  it("goes with the logo when its picture is replaced", () => {
    const logos = [logo("A", { chosenFor: "light" })];
    const redrawn = logos.map((l) => ({
      ...l,
      url: "https://example.com/new.svg",
    }));
    expect(
      logoUrlFor(
        sanitizeKitDoc({ ...EMPTY_KIT, logos: redrawn }).logos,
        "light"
      )
    ).toBe("https://example.com/new.svg");
  });
});
