import { expect, it } from "vitest";
import {
  cleanResumeContent,
  SAMPLE_RESUME_CONTENT,
} from "../../config/resumeContent";
import { rulesUsed, walkLayout } from "../../config/resumeEdit";
import { cleanResumeLayout } from "../../config/resumeLayout";
import {
  cleanResumeDesign,
  cleanResumeSlug,
  resumeSlugOf,
} from "../../config/resumeRecord";
import { RESUME_TEMPLATES, templateDesign } from "../../config/resumeTemplates";
import { cleanResumeTheme, PAGE_RULE, ruleCss } from "../../config/resumeTheme";

it.each(RESUME_TEMPLATES.map((t) => t.id))(
  "the %s design is stored exactly as it is written",
  (id) => {
    const design = templateDesign(id);
    expect(cleanResumeLayout(design.layout)).toEqual(design.layout);
    expect(cleanResumeTheme(design.theme)).toEqual(design.theme);
    expect(cleanResumeDesign(JSON.parse(JSON.stringify(design)))).toEqual(
      design
    );
  }
);

it.each(RESUME_TEMPLATES.map((t) => t.id))(
  "the %s design names only rules it has, and no two siblings share an id",
  (id) => {
    const { layout, theme } = templateDesign(id);
    expect(theme[PAGE_RULE]).toBeDefined();
    for (const rule of rulesUsed(layout)) {
      expect(theme[rule], rule).toBeDefined();
    }
    const paths = walkLayout(layout).map((w) => w.path.join("/"));
    expect(new Set(paths).size).toBe(paths.length);
  }
);

it("gives an unknown design name the first design", () => {
  expect(templateDesign("nobody")).toEqual(
    templateDesign(RESUME_TEMPLATES[0]?.id ?? "")
  );
});

it("keeps sample words through cleaning, and drops what is not a resume", () => {
  expect(cleanResumeContent(SAMPLE_RESUME_CONTENT)).toEqual(
    SAMPLE_RESUME_CONTENT
  );
  const cleaned = cleanResumeContent({ experience: "no", extra: 1, name: 7 });
  expect(cleaned.experience).toEqual([]);
  expect(cleaned.name).toBe("");
  expect("extra" in cleaned).toBe(false);
});

it("drops style values that are not allowed", () => {
  const theme = cleanResumeTheme({
    "bad name": { color: "#000000" },
    ok: { color: "red; position: fixed", fontSize: 12, position: "fixed" },
  });
  expect(theme).toEqual({ ok: { fontSize: 12 } });
  expect(ruleCss({ fontSize: 12, lineHeight: 1.4 })).toEqual({
    fontSize: "12pt",
    lineHeight: 1.4,
  });
});

it("makes an address from a name", () => {
  expect(resumeSlugOf("  Ada Lovelace, PhD ")).toBe("ada-lovelace-phd");
  expect(cleanResumeSlug("ada-lovelace")).toBe("ada-lovelace");
  expect(cleanResumeSlug("Ada Lovelace")).toBeNull();
});
