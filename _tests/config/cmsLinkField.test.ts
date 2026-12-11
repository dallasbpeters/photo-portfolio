import { expect, it } from "vitest";
import { cleanValue } from "../../config/cmsModel.js";

const link = { id: "more", name: "Read next", type: "link" as const };

it("keeps every kind of link a CMS link field can hold, and nothing unsafe", () => {
  for (const kept of [
    "page:about",
    "cms:00000000-0000-4000-8000-000000000102",
    "#contact",
    "/pricing",
    "https://example.com/a",
    "mailto:hello@example.com",
    "tel:+15551234",
  ]) {
    expect(cleanValue(link, kept)).toBe(
      kept.startsWith("https") ? new URL(kept).href : kept
    );
  }
  expect(cleanValue(link, "javascript:alert(1)")).toBeNull();
  expect(cleanValue(link, "")).toBeNull();
});

it("keeps an icon field's icon name, and nothing else", () => {
  const icon = { id: "glyph", name: "Icon", type: "icon" as const };
  expect(cleanValue(icon, "Tick02Icon")).toBe("Tick02Icon");
  expect(cleanValue(icon, "<svg>")).toBeNull();
  expect(cleanValue(icon, "")).toBeNull();
});
