import { beforeEach, describe, expect, it, vi } from "vitest";
import { SITES, siteOrigin } from "../../../config/sites";

/**
 * Search settings are opt-in per site. dallas-images has them; the other two
 * sites must keep their sitemap host and share cards exactly as they were.
 */

const sql = vi.fn();
vi.mock("../../../api/_lib/db.js", () => ({
  getSql: () => {
    const tag = (strings: TemplateStringsArray) => sql(strings.join("?"));
    tag.unsafe = (value: string) => value;
    return tag;
  },
}));
vi.mock("../../../api/_lib/shellBrand.js", () => ({
  brandShellCard: async () => null,
}));

let siteKey: keyof typeof SITES = "dallas-images";
vi.mock("../../../api/_lib/site.js", () => ({
  getSite: () => SITES[siteKey],
}));

const { describeContent, describePhoto, shareCardFor } = await import(
  "../../../api/_lib/shareCard"
);

const PHOTO_ROW = {
  alt: null,
  category_id: "c",
  category_label: "Print",
  category_slug: "print",
  chrome_url: null,
  created_at: "2026-10-17T00:00:00Z",
  exif: null,
  height: 10,
  id: "2cabd5d8-5c5f-4376-90f1-263fab341f09",
  is_featured: false,
  is_published: true,
  lqip: null,
  original_height: null,
  original_url: null,
  original_width: null,
  show_chrome: false,
  sort_order: 0,
  title: "unruly chain imprint",
  url: "https://blob.example/photo.png",
  width: 10,
};

const ABOUT = {
  content: {
    content: [
      { attrs: { src: "x.jpg" }, type: "pageVideo" },
      {
        content: [
          {
            text: "I'm a product designer at RoleModel Software, and I've been doing this for about twenty years. I like the messy early part — the part where nobody's sure what we're building yet — and I like being close to the code.",
            type: "text",
          },
        ],
        type: "paragraph",
      },
    ],
    type: "doc",
  },
  title: "About Me",
};

/** Answers each query by what it reads. */
const answer = (query: string): unknown[] => {
  if (query.includes("site_settings")) {
    return [];
  }
  if (query.includes("FROM pages")) {
    return query.includes("slug") ? [ABOUT] : [];
  }
  if (query.includes("FROM photos")) {
    return [PHOTO_ROW];
  }
  return [];
};

beforeEach(() => {
  sql.mockReset();
  sql.mockImplementation(async (query: string) => answer(query));
  siteKey = "dallas-images";
});

describe("siteOrigin", () => {
  it("names www for dallas-images, which the apex redirects to", () => {
    expect(siteOrigin(SITES["dallas-images"])).toBe(
      "https://www.dallaspeters.com"
    );
  });

  it("keeps the apex domain for sites without seo", () => {
    expect(siteOrigin(SITES.addison)).toBe("https://addisonsphotos.com");
    expect(siteOrigin(SITES.cyan)).toBe("https://cyansphotos.com");
  });
});

describe("describeContent", () => {
  it("keeps whole sentences of the first paragraph that fit", () => {
    expect(describeContent(ABOUT.content)).toBe(
      "I'm a product designer at RoleModel Software, and I've been doing this for about twenty years."
    );
  });

  it("cuts one long sentence at a word", () => {
    const long = `${"word ".repeat(60).trim()}.`;
    const out = describeContent({
      content: [{ content: [{ text: long, type: "text" }], type: "paragraph" }],
    });
    expect(out.length).toBeLessThanOrEqual(160);
    expect(out.endsWith("word…")).toBe(true);
  });

  it("is empty for a page with no paragraph", () => {
    expect(describeContent({ content: [], type: "doc" })).toBe("");
    expect(describeContent(null)).toBe("");
  });
});

describe("describePhoto", () => {
  const settings = { name: "Dallas Peters Design", ownerName: "Dallas Peters" };

  it("uses a template when the caption is only the title", () => {
    expect(
      describePhoto(
        {
          alt: "unruly chain imprint",
          categoryLabel: "Print",
          title: "unruly chain imprint",
        },
        settings
      )
    ).toBe(
      "unruly chain imprint (Print) by Dallas Peters. Browse more photography and design work at Dallas Peters Design."
    );
  });

  it("adds a real caption after the title", () => {
    expect(
      describePhoto(
        {
          alt: "Rust pressed into clay",
          categoryLabel: "Print",
          title: "Imprint",
        },
        settings
      )
    ).toBe("Imprint. Rust pressed into clay. By Dallas Peters.");
  });
});

describe("shareCardFor on dallas-images", () => {
  it("home: the seo description, www canonical, no heading", async () => {
    const { card } = await shareCardFor("/", "https://dallaspeters.com");
    expect(card.description).toBe(SITES["dallas-images"].seo?.description);
    expect(card.canonical).toBe("https://www.dallaspeters.com/");
    expect(card.heading).toBeUndefined();
    expect(card.image).toContain("https://www.dallaspeters.com/_vercel/image");
  });

  it("about: its own description and heading, and the home picture", async () => {
    const { card } = await shareCardFor(
      "/about",
      "https://www.dallaspeters.com"
    );
    expect(card.heading).toBe("About Me");
    expect(card.description).toBe(
      "I'm a product designer at RoleModel Software, and I've been doing this for about twenty years."
    );
    expect(card.canonical).toBe("https://www.dallaspeters.com/about");
    expect(card.image).toContain("photo.png");
  });

  it("photo: the photo title as heading", async () => {
    const { card } = await shareCardFor(
      `/photo/${PHOTO_ROW.id}`,
      "https://www.dallaspeters.com"
    );
    expect(card.heading).toBe("unruly chain imprint");
    expect(card.description).toContain("(Print) by");
    expect(card.canonical).toBe(
      `https://www.dallaspeters.com/photo/${PHOTO_ROW.id}`
    );
  });
});

describe("shareCardFor on a site without seo", () => {
  it("leaves addison's cards as they were", async () => {
    siteKey = "addison";
    const { card } = await shareCardFor("/about", "https://addisonsphotos.com");
    expect(card.canonical).toBeUndefined();
    expect(card.heading).toBeUndefined();
    expect(card.image).toBeUndefined();
    expect(card.url).toBe("https://addisonsphotos.com/about");
    expect(card.description).toBe(
      `${SITES.addison.tagline} — ${SITES.addison.ownerName}.`
    );
  });
});
