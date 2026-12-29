import { describe, expect, it } from "vitest";
import {
  EMPTY_KIT,
  type LogoEntry,
  sanitizeKitDoc,
} from "../../config/brandKit";
import {
  chosenChanges,
  chosenLogo,
  followChosen,
  groundOfLogo,
  kitLogoLinkOf,
  linkedTo,
  linkKitLogos,
  logoFor,
  logoUrlFor,
  toggleChosen,
  unlinked,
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

describe("linked logos follow the choice", () => {
  const light = {
    chosenFor: "light" as const,
    label: "Mark",
    url: "https://x/a.svg",
  };
  const dark = {
    chosenFor: "dark" as const,
    label: "Mark white",
    url: "https://x/b.svg",
  };
  const other = { label: "Alt", url: "https://x/c.svg" };

  it("reads a link only when it is well formed", () => {
    expect(kitLogoLinkOf({ kitLogo: { ground: "dark", kitId: "k1" } })).toEqual(
      {
        ground: "dark",
        kitId: "k1",
      }
    );
    expect(
      kitLogoLinkOf({ kitLogo: { ground: "both", kitId: "k1" } })
    ).toBeNull();
    expect(
      kitLogoLinkOf({ kitLogo: { ground: "light", kitId: "a b" } })
    ).toBeNull();
    expect(kitLogoLinkOf(null)).toBeNull();
  });

  it("keeps Auto, and drops a stray auto value", () => {
    expect(
      kitLogoLinkOf({ kitLogo: { auto: true, ground: "dark", kitId: "k1" } })
    ).toEqual({ auto: true, ground: "dark", kitId: "k1" });
    expect(
      kitLogoLinkOf({ kitLogo: { auto: "yes", ground: "dark", kitId: "k1" } })
    ).toEqual({ ground: "dark", kitId: "k1" });
  });

  it("names the grounds whose logo changed", () => {
    const moved = [
      { ...light, chosenFor: undefined },
      dark,
      { ...other, chosenFor: "light" as const },
    ];
    expect(chosenChanges([light, dark, other], moved)).toEqual([
      { ground: "light", url: "https://x/c.svg" },
    ]);
    expect(chosenChanges([light, dark], [light, dark])).toEqual([]);
  });

  it("gives linked copies the new picture and leaves the rest alone", () => {
    const linked = {
      config: { kitLogo: { ground: "light", kitId: "k1" } },
      imageUrl: "https://x/a.svg",
      thumbUrl: "https://x/a.svg",
    };
    const plain = { imageUrl: "https://x/a.svg", thumbUrl: "https://x/a.svg" };
    const otherKit = {
      ...linked,
      config: { kitLogo: { ground: "light", kitId: "k2" } },
    };
    const changes = [{ ground: "light" as const, url: "https://x/c.svg" }];
    const [a, b, c] = followChosen([linked, plain, otherKit], "k1", changes);
    expect(a.imageUrl).toBe("https://x/c.svg");
    expect(a.thumbUrl).toBe("https://x/c.svg");
    expect(b).toBe(plain);
    expect(c).toBe(otherKit);
  });

  it("returns the same value when nothing is linked", () => {
    const items = [{ imageUrl: "https://x/a.svg" }];
    expect(
      followChosen(items, "k1", [{ ground: "dark", url: "https://x/z.svg" }])
    ).toBe(items);
  });
});

describe("linking a placed logo", () => {
  const logos: LogoEntry[] = [
    logo("Mark", { chosenFor: "light" }),
    logo("Mark white", { chosenFor: "dark" }),
    logo("Alt"),
  ];
  const [light, dark, alt] = logos.map((l) => l.url);

  it("names the ground a picture is the logo for", () => {
    expect(groundOfLogo(logos, light)).toBe("light");
    expect(groundOfLogo(logos, dark)).toBe("dark");
    expect(groundOfLogo(logos, alt)).toBeNull();
    expect(groundOfLogo(logos, null)).toBeNull();
  });

  it("calls a light logo shown on dark the light one's", () => {
    const one = [logo("Primary")];
    expect(groundOfLogo(one, one[0].url)).toBe("light");
  });

  it("links the kit's logos in a made design, and only those", () => {
    const items = [
      { config: { fit: "contain" }, imageUrl: light },
      { config: null, imageUrl: dark },
      { config: null, imageUrl: alt },
      { body: "Name", config: null, imageUrl: null },
    ];
    const [a, b, c, d] = linkKitLogos(items, "k1", logos);
    expect(a.config).toEqual({
      fit: "contain",
      kitLogo: { ground: "light", kitId: "k1" },
    });
    expect(b.config).toEqual({ kitLogo: { ground: "dark", kitId: "k1" } });
    expect(c).toBe(items[2]);
    expect(d).toBe(items[3]);
  });

  it("leaves a logo already linked as it is", () => {
    const item = {
      config: { kitLogo: { ground: "dark", kitId: "k2" } },
      imageUrl: light,
    };
    expect(linkKitLogos([item], "k1", logos)[0]).toBe(item);
  });

  it("switches a linked logo to the other ground's picture", () => {
    const item = { config: { radius: 4 }, imageUrl: light, thumbUrl: light };
    const next = linkedTo(item, "k1", logos, "dark");
    expect(next.imageUrl).toBe(dark);
    expect(next.thumbUrl).toBe(dark);
    expect(next.config).toEqual({
      kitLogo: { ground: "dark", kitId: "k1" },
      radius: 4,
    });
  });

  it("unlinks: the picture stays, the link goes", () => {
    const item = {
      config: { kitLogo: { ground: "light", kitId: "k1" }, radius: 4 },
      imageUrl: light,
    };
    expect(unlinked(item)).toEqual({ config: { radius: 4 }, imageUrl: light });
    expect(
      unlinked({ config: { kitLogo: { ground: "light", kitId: "k1" } } }).config
    ).toBeNull();
  });
});
