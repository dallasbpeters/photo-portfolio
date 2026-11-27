import {
  type BrandGuidelines,
  EMPTY_GUIDELINES,
  hasGuidelines,
  sanitizeGuidelines,
} from "../../config/brandGuidelines.js";
import { designMd } from "../../config/designMd.js";
import type { BrandKitDto } from "./brandKitStore.js";
import { describeWithClaude } from "./claudeVision.js";

/**
 * A brand's deep analysis, written by Claude from the kit.
 *
 * The kit already holds the brand's facts, and the guide's own Color and Type
 * sections already show the palette and the type scale. So this is not a spec:
 * it is the strategy behind the brand — who it is for, what it claims, its
 * story, values, personality, voice and imagery direction — written as prose a
 * designer or an outside team can actually think with.
 *
 * Returned as structured fields (config/brandGuidelines.ts) so the guide can
 * render each part as its own designed block, in the brand's own faces and
 * colours.
 */

const SYSTEM = `You are a brand strategist. From a brand's facts, write a deep brand analysis — the thinking behind the brand, not a spec of its visual parts.

Reply with JSON only, no prose, no code fences:
{"audience":"","positioning":"","not":"","story":"","values":[{"name":"","why":""}],"personality":[{"from":"","to":"","at":0.5}],"voice":[{"principle":"","onBrand":"","offBrand":""}],"headlines":[""],"imagery":""}

Rules:
- Ground everything in the facts given. Never invent a product, a claim, a number or a fact that is not there; where the facts are thin, write what the brand's voice and name imply, not specifics you cannot support.
- Leave out colours, hex codes, font names and pixel sizes entirely — a separate Color and Type section already shows those. This is strategy, not a spec.
- "audience": who the brand is for, the problem they have, and the moment they meet the brand. 2 to 4 sentences.
- "positioning": the single claim the brand stands for, in one sentence. "not": what it is explicitly not, a short phrase.
- "story": the brand's reason to exist, 3 to 5 sentences.
- "values": 3 or 4 values. Each "name" is a word or two; "why" is one or two sentences on why it matters and how it shows up.
- "personality": 3 to 5 traits as spectrums. "from" and "to" are opposite poles (for example "Clinical" and "Warm"); "at" is 0 (fully "from") to 1 (fully "to").
- "voice": 3 or 4 principles. Each "principle" is the rule in a few words; "onBrand" is a sentence that follows it; "offBrand" is a sentence that breaks it.
- "headlines": 3 to 5 sample headlines a writer could use, in the brand's voice.
- "imagery": what photography should show and what it should avoid, 2 to 3 sentences.
- No emoji. Plain, confident prose.`;

const prompt = (md: string): string =>
  `Here is the brand as structured facts (its DESIGN.md), including its voice and any notes:\n\n${md}\n\nWrite this brand's deep analysis as JSON, following the system message. Base it on these facts and the brand's voice; do not restate its colours or fonts.`;

/** The analysis out of a model reply, tolerating fences or stray prose. */
const parse = (text: string): BrandGuidelines => {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) {
    return EMPTY_GUIDELINES;
  }
  try {
    return sanitizeGuidelines(JSON.parse(text.slice(start, end + 1)));
  } catch {
    return EMPTY_GUIDELINES;
  }
};

export const writeGuidelines = async (
  kit: BrandKitDto
): Promise<BrandGuidelines> => {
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
  const guidelines = parse(reply);
  if (!hasGuidelines(guidelines)) {
    throw new Error("The analysis came back empty");
  }
  return guidelines;
};
