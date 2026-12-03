import {
  adobeFontCss,
  fontshareFontCss,
  googleFontCss,
  isUploadedFontCss,
  parseFontRef,
} from "./fontRef.js";

const VARIABLE_SUFFIX = / Variable$/;
export type SectionFont = Record<string, string | number>;
const keys = [
  "fontFamily",
  "fontSize",
  "fontWeight",
  "variant",
  "fontStyle",
  "lineHeight",
  "letterSpacing",
  "textAlign",
  "color",
];
export function cleanSectionFont(value: unknown): SectionFont | undefined {
  if (!value || typeof value !== "object") {
    return;
  }
  const result: SectionFont = {};
  for (const key of keys) {
    const property = Reflect.get(value, key);
    if (
      (typeof property === "string" && property && property.length <= 256) ||
      (typeof property === "number" && Number.isFinite(property))
    ) {
      result[key] = property;
    }
  }
  const sheet = Reflect.get(value, "fontStylesheet");
  if (validFontSheet(sheet)) {
    result.fontStylesheet = sheet;
  }
  return Object.keys(result).length ? result : undefined;
}
// This validator is also serialized into the isolated Framer renderer.
export function validFontSheet(value: unknown): value is string {
  if (typeof value !== "string") {
    return false;
  }
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      ([
        "fonts.googleapis.com",
        "use.typekit.net",
        "api.fontshare.com",
      ].includes(url.hostname) ||
        // biome-ignore lint/performance/useTopLevelRegex: this function is serialized into the component frame.
        (/^[a-z0-9]+\.public\.blob\.vercel-storage\.com$/.test(url.hostname) &&
          // biome-ignore lint/performance/useTopLevelRegex: this function is serialized into the component frame.
          /^\/brand-fonts\/[\w.-]+\.css$/.test(url.pathname)) ||
        (url.pathname === "/fonts/exposure.css" &&
          url.hostname === "www.dallaspeters.com"))
    );
  } catch {
    return false;
  }
}
export function fontSheet(refId: string | null) {
  const ref = parseFontRef(refId);
  if (!ref) {
    return;
  }
  if (ref.source === "upload") {
    return isUploadedFontCss(ref.url) ? ref.url : undefined;
  }
  if (ref.source === "adobe") {
    return adobeFontCss(ref.kitId ?? "");
  }
  if (ref.source === "fontshare") {
    return fontshareFontCss(ref.slug ?? "");
  }
  if (ref.fontId === "exposure") {
    return "https://www.dallaspeters.com/fonts/exposure.css";
  }
  return googleFontCss(ref.family.replace(VARIABLE_SUFFIX, ""));
}
