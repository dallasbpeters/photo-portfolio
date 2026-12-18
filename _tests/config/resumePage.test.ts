import { describe, expect, it } from "vitest";
import {
  cleanResume,
  cleanStyle,
  dateRange,
  isResumeContent,
  linesOf,
  resumeContent,
  resumeOfContent,
  STYLE_CHOICES,
  STYLE_COLORS,
  STYLE_RANGES,
  skillsOf,
} from "../../config/resumePage";
import { SECTION_TEMPLATES, sampleResume } from "../../config/resumeSample";
import {
  RESUME_THEME_IDS,
  RESUME_THEMES,
  resolveResumeStyle,
  withSetting,
} from "../../config/resumeThemes";
import { findFont, isHexColor } from "../../config/theme";

describe("resume themes", () => {
  it("each sets every setting, within its range, in fonts the app ships", () => {
    for (const theme of RESUME_THEMES) {
      const { style } = theme;
      for (const [key, range] of Object.entries(STYLE_RANGES)) {
        const value = style[key as keyof typeof STYLE_RANGES];
        expect(value, `${theme.id}.${key}`).toBeGreaterThanOrEqual(range.min);
        expect(value, `${theme.id}.${key}`).toBeLessThanOrEqual(range.max);
      }
      for (const [key, allowed] of Object.entries(STYLE_CHOICES)) {
        expect(allowed, `${theme.id}.${key}`).toContain(
          style[key as keyof typeof STYLE_CHOICES]
        );
      }
      for (const key of STYLE_COLORS) {
        expect(isHexColor(style[key]), `${theme.id}.${key}`).toBe(true);
      }
      expect(findFont(style.headingFont), theme.id).toBeDefined();
      expect(findFont(style.bodyFont), theme.id).toBeDefined();
    }
  });

  it("have unique ids", () => {
    expect(new Set(RESUME_THEME_IDS).size).toBe(RESUME_THEMES.length);
  });
});

describe("withSetting", () => {
  it("stores a change and forgets one set back to the theme's value", () => {
    const doc = { style: {}, theme: "modern" };
    const changed = withSetting(doc, "accent", "#ff0000");
    expect(changed).toEqual({ accent: "#ff0000" });
    expect(resolveResumeStyle({ style: changed, theme: "modern" }).accent).toBe(
      "#ff0000"
    );
    const theme = RESUME_THEMES.find((t) => t.id === "modern");
    expect(
      withSetting(
        { style: changed, theme: "modern" },
        "accent",
        theme?.style.accent as string
      )
    ).toEqual({});
  });
});

describe("cleanStyle", () => {
  it("clamps numbers, drops unknown choices, bad colors and unknown keys", () => {
    expect(
      cleanStyle({
        accent: "red",
        baseSize: 99,
        evil: "x",
        ink: "#123456",
        layout: "sideways",
        margin: -4,
        titleStyle: "bar",
      })
    ).toEqual({
      baseSize: STYLE_RANGES.baseSize.max,
      ink: "#123456",
      margin: STYLE_RANGES.margin.min,
      titleStyle: "bar",
    });
  });
});

describe("cleanResume", () => {
  it("rebuilds a usable resume from anything", () => {
    const doc = cleanResume("nonsense", RESUME_THEME_IDS);
    expect(doc.theme).toBe(RESUME_THEME_IDS[0]);
    expect(doc.page).toBe("letter");
    expect(doc.data.sections).toEqual([]);
    expect(doc.data.name).toBe("");
  });

  it("keeps a sample resume as it is", () => {
    const sample = sampleResume("swiss");
    expect(cleanResume(sample, RESUME_THEME_IDS)).toEqual(sample);
  });

  it("falls back to the first theme for one it does not know", () => {
    expect(cleanResume({ theme: "gone" }, RESUME_THEME_IDS).theme).toBe(
      RESUME_THEME_IDS[0]
    );
  });

  it("fills in what a section or item lacks", () => {
    const doc = cleanResume(
      { data: { sections: [{ items: [{ title: "Lead" }], kind: "weird" }] } },
      RESUME_THEME_IDS
    );
    const [section] = doc.data.sections;
    expect(section?.kind).toBe("entries");
    expect(section?.column).toBe("main");
    expect(section?.items[0]?.title).toBe("Lead");
    expect(section?.items[0]?.detail).toBe("");
  });
});

describe("page content", () => {
  it("rides on an editor document, which the pages API already accepts", () => {
    const content = resumeContent(sampleResume());
    expect(content.type).toBe("doc");
    expect(Array.isArray(content.content)).toBe(true);
    expect(isResumeContent(content)).toBe(true);
    expect(resumeOfContent(content)).toBe(content.resume);
  });

  it("is not found in an ordinary page", () => {
    expect(isResumeContent({ content: [], type: "doc" })).toBe(false);
    expect(isResumeContent(null)).toBe(false);
  });
});

describe("text helpers", () => {
  it("splits lines and strips typed bullet marks", () => {
    expect(linesOf("- One\n\n• Two\n  * Three ")).toEqual([
      "One",
      "Two",
      "Three",
    ]);
  });

  it("splits skills on commas and lines", () => {
    expect(skillsOf("Figma, React\nCSS,, ")).toEqual(["Figma", "React", "CSS"]);
  });

  it("writes a date range only with the ends it has", () => {
    expect(dateRange("2021", "Now")).toBe("2021 – Now");
    expect(dateRange("", "2019")).toBe("2019");
    expect(dateRange(" ", "")).toBe("");
  });
});

it("offers every kind of section", () => {
  const kinds = new Set(SECTION_TEMPLATES.map((t) => t.kind));
  expect([...kinds].sort()).toEqual(["entries", "list", "skills", "text"]);
});
