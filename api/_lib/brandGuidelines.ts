import { designMd } from "../../config/designMd.js";
import type { BrandKitDto } from "./brandKitStore.js";
import { describeWithClaude } from "./claudeVision.js";

/** Safety ceiling, matching the kit document's own (config/brandKit.ts). */
const MAX_GUIDELINES = 16_000;

/**
 * The brand's guidelines, written by Claude from the kit.
 *
 * The kit already knows its facts — palette, type, logos, imagery, voice — and
 * the DESIGN.md builder (config/designMd.ts) lays them out. Those facts are the
 * context; Claude turns them into the prose a designer or an outside team can
 * actually follow. Grounded in the facts on purpose: a brand guide that invents
 * a rule nobody set is worse than none.
 *
 * Returned as a small Markdown subset (## / ### headings, - bullets, **bold**)
 * so the guide can render it with no HTML, and stored on the kit as a new
 * version.
 */

const SYSTEM = `You write a brand's usage guidelines from its facts.

Reply with the guidelines as Markdown and nothing else — no preamble, no sign-off, no code fences. Use "## " for each section heading, "### " for a sub-heading, "- " for bullets, and "**bold**" sparingly for a term being defined. Plain paragraphs otherwise.

Rules:
- Ground every statement in the facts you are given. Never invent a color, a font, a number, a claim or a rule that is not there.
- Write for someone applying the brand, not admiring it: concrete, practical, in the imperative where it helps ("Set headlines in…", "Never recolor the logo").
- Cover, in this order, only the sections the facts support: Logo, Color, Type, Voice & tone, Imagery, and Do's and don'ts. Skip a section the facts say nothing about.
- Under Voice & tone, give one short on-brand example line and one off-brand line, drawn from the stated voice.
- No emoji, no exclamation marks unless the voice calls for them.`;

const prompt = (md: string): string =>
  `Here is the brand as structured facts (its DESIGN.md):\n\n${md}\n\nWrite this brand's guidelines from these facts, following the rules in the system message.`;

export const writeGuidelines = async (kit: BrandKitDto): Promise<string> => {
  const md = designMd({
    doc: kit.resolvedDoc,
    name: kit.name,
    parentName: kit.parentName,
    version: kit.version,
  });
  const reply = await describeWithClaude(
    kit.resolvedDoc.onBrand.slice(0, 3),
    SYSTEM,
    prompt(md),
    4000
  );
  const text = reply.trim().slice(0, MAX_GUIDELINES);
  if (!text) {
    throw new Error("The guidelines came back empty");
  }
  return text;
};
