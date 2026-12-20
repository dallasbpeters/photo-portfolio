import type { BrandKitDoc } from "./brandKit.js";

/**
 * How a brand speaks, as one block of text for whatever writes in its name:
 * the social layouts' "Write for …" (api/_lib/creativeCopy.ts), a page
 * section's words (api/_lib/sectionWriter.ts) and the canvas agent
 * (src/boards/agent). From the kit's guidelines (positioning, audience,
 * voice principles with a line that follows each and one that breaks it,
 * sample headlines) and its voice notes and decisions. One description, so
 * every writer hears the same brand.
 */

const MAX = 6000;

const pole = (at: number, from: string, to: string) => {
  if (at < 0.35) {
    return from;
  }
  if (at > 0.65) {
    return to;
  }
  return `between ${from} and ${to}`;
};

export const brandVoiceContext = (doc: BrandKitDoc | null): string => {
  if (!doc) {
    return "";
  }
  const g = doc.guidelines;
  const notes = doc.references
    .slice(0, 8)
    .map((r) => `- ${r.title}: ${r.body}`.slice(0, 400));
  const parts = [
    g.positioning && `Positioning: ${g.positioning}`,
    g.story && `Story: ${g.story}`,
    g.audience && `Who it is for: ${g.audience}`,
    g.not && `What it is not: ${g.not}`,
    g.personality.length > 0 &&
      `Personality: ${g.personality.map((p) => pole(p.at, p.from, p.to)).join("; ")}`,
    g.values.length > 0 &&
      `Values: ${g.values.map((v) => `${v.name} (${v.why})`).join("; ")}`,
    g.voice.length > 0 &&
      `Voice principles:\n${g.voice
        .slice(0, 6)
        .map((v) => `- ${v.principle}. Say: ${v.onBrand} Not: ${v.offBrand}`)
        .join("\n")}`,
    g.headlines.length > 0 &&
      `Headlines in the brand's voice:\n${g.headlines
        .slice(0, 5)
        .map((h) => `- ${h}`)
        .join("\n")}`,
    doc.voice.trim() && `Voice notes: ${doc.voice.trim()}`,
    notes.length > 0 && `Brand decisions and feedback:\n${notes.join("\n")}`,
  ].filter((part): part is string => Boolean(part));
  return parts.join("\n").slice(0, MAX);
};
