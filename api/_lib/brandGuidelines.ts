import {
  type BrandGuidelines,
  EMPTY_GUIDELINES,
  hasGuidelines,
  rationaleFor,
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
 * Typography is the one place it names a font: not to restate the faces, but
 * to say why each was chosen and how the faces work together, which the Type
 * section can show beside the specimens but cannot work out for itself.
 *
 * Returned as structured fields (config/brandGuidelines.ts) so the guide can
 * render each part as its own designed block, in the brand's own faces and
 * colours.
 */

const SYSTEM = `You are a brand strategist. From a brand's facts, write a deep brand analysis — the thinking behind the brand, not a spec of its visual parts.

Reply with JSON only, no prose, no code fences:
{"audience":"","positioning":"","not":"","story":"","values":[{"name":"","why":""}],"personality":[{"from":"","to":"","at":0.5}],"voice":[{"principle":"","onBrand":"","offBrand":""}],"headlines":[""],"imagery":"","typography":{"approach":"","faces":[{"name":"","why":"","use":""}],"pairing":""}}

Rules:
- Ground everything in the facts given. Never invent a product, a claim, a number or a fact that is not there; where the facts are thin, write what the brand's voice and name imply, not specifics you cannot support.
- Leave out colours, hex codes and pixel sizes entirely, and name fonts only inside "typography" — a separate Color and Type section already shows those. This is strategy, not a spec.
- "audience": who the brand is for, the problem they have, and the moment they meet the brand. 2 to 4 sentences.
- "positioning": the single claim the brand stands for, in one sentence. "not": what it is explicitly not, a short phrase.
- "story": the brand's reason to exist, 3 to 5 sentences.
- "values": 3 or 4 values. Each "name" is a word or two; "why" is one or two sentences on why it matters and how it shows up.
- "personality": 3 to 5 traits as spectrums. "from" and "to" are opposite poles (for example "Clinical" and "Warm"); "at" is 0 (fully "from") to 1 (fully "to").
- "voice": 3 or 4 principles. Each "principle" is the rule in a few words; "onBrand" is a sentence that follows it; "offBrand" is a sentence that breaks it.
- "headlines": 3 to 5 sample headlines a writer could use, in the brand's voice.
- "imagery": what photography should show and what it should avoid, 2 to 3 sentences.
- "typography": the reasoning behind the brand's typefaces, for a designer who has to defend the choice. Use only the typefaces listed under Typography in the facts; if there are none, leave "faces" empty and the rest blank.
  - "approach": the type's overall stance and what it says about the brand, 1 to 2 sentences.
  - "faces": one entry per listed typeface. "name" is the typeface's name exactly as listed. "why" is 2 to 3 sentences on why it fits this brand: the character of its letterforms (for example its proportions, contrast, terminals, x-height or width), how it reads at the sizes it is given, and which part of the brand's personality it carries. "use" is one or two sentences on the job it does: the role, the weights, and where it should and should not appear.
  - "pairing": with two or more faces, 2 to 3 sentences on why they work together (contrast of structure or tone, shared proportions) and how the hierarchy divides between them. With one face, how it carries the whole hierarchy on its own.
  - Describe what is true of the typeface as you know it. Where you do not know a face, reason from its name, role and weights rather than inventing its history, designer or features.
- No emoji. Plain, confident prose.`;

interface Face {
  name: string;
  role: string;
}

/** "Geist (body), Literata (headline), Space Mono (mono)". */
const faceList = (faces: Face[]): string =>
  faces.map((f) => (f.role ? `${f.name} (${f.role})` : f.name)).join(", ");

const prompt = (md: string, faces: Face[]): string =>
  `Here is the brand as structured facts (its DESIGN.md), including its voice and any notes:\n\n${md}\n\nWrite this brand's deep analysis as JSON, following the system message. Base it on these facts and the brand's voice; do not restate its colours, and name its fonts only in "typography".${
    faces.length
      ? `\n\nThe brand has ${faces.length} typeface${faces.length === 1 ? "" : "s"}: ${faceList(faces)}. "typography.faces" must have exactly one entry for each of them, a mono or code face included, and "approach" and "pairing" must speak to all of them.`
      : ""
  }`;

const FACES_SYSTEM = `You are a brand strategist. Write the reasoning for the typefaces you are given, for a designer who has to defend the choice.

Reply with JSON only, no prose, no code fences:
{"faces":[{"name":"","why":"","use":""}]}

One entry per typeface given, "name" exactly as given. "why" is 2 to 3 sentences on why it fits this brand: the character of its letterforms, how it reads at the sizes it is given, and which part of the brand's personality it carries. "use" is one or two sentences on the job it does: the role, the weights, and where it should and should not appear. For a mono or code face, say what it is for (code, data, labels, numbers) and where it must not be used. Where you do not know a face, reason from its name, role and weights rather than inventing its history. No emoji.`;

/**
 * The reasoning for faces the analysis left out. The model tends to drop a
 * mono face it sees as secondary, and the guide then reads every reason as
 * out of date, so each missing face is asked for on its own.
 */
const missingFaces = async (
  kit: BrandKitDto,
  md: string,
  missing: Face[]
): Promise<BrandGuidelines["typography"]["faces"]> => {
  const reply = await describeWithClaude(
    kit.resolvedDoc.onBrand.slice(0, 1),
    FACES_SYSTEM,
    `The brand, as structured facts:\n\n${md}\n\nWrite the reasoning for these typefaces only: ${faceList(missing)}.`,
    1500
  );
  const start = reply.indexOf("{");
  const end = reply.lastIndexOf("}");
  if (start < 0 || end <= start) {
    return [];
  }
  try {
    const { faces } = JSON.parse(reply.slice(start, end + 1)) as {
      faces?: unknown;
    };
    return sanitizeGuidelines({ typography: { faces } }).typography.faces;
  } catch {
    return [];
  }
};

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
  const faces: Face[] = kit.resolvedDoc.typefaces.map((f) => ({
    name: f.name,
    role: f.role,
  }));
  const reply = await describeWithClaude(
    kit.resolvedDoc.onBrand.slice(0, 3),
    SYSTEM,
    prompt(md, faces),
    // The type reasoning added a few hundred words to the reply.
    5000
  );
  const guidelines = parse(reply);
  if (!hasGuidelines(guidelines)) {
    throw new Error("The analysis came back empty");
  }
  const missing = faces.filter(
    (f) => !rationaleFor(guidelines.typography, f.name)
  );
  if (missing.length === 0) {
    return guidelines;
  }
  const added = await missingFaces(kit, md, missing).catch(() => []);
  return {
    ...guidelines,
    typography: {
      ...guidelines.typography,
      faces: [...guidelines.typography.faces, ...added],
    },
  };
};
