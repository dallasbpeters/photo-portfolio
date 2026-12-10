import type { BrandKitDoc } from "../../config/brandKit.js";
import { brandVoiceContext } from "../../config/brandVoice.js";
import { COPY_ROLE_NOTES, isCopyRole } from "../../config/copyRoles.js";
import { loadKit } from "./brandKitStore.js";
import { describeWithClaude } from "./claudeVision.js";
import type { getSql } from "./db.js";

/**
 * Words for every text box in a design, in the brand's voice: the Brand
 * panel's writer (src/boards/creative/BrandPanel.tsx). It is given each box
 * as it is (its words, size, place, and its job when the layer says), so
 * the words go where they belong, not where a guess put them. Three
 * variants, each a set of words for every box; or one, translated.
 */

const MAX_BOXES = 16;
const MAX_TEXT = 400;

export interface FrameBox {
  id: string;
  /** Its job when the layer says (config/copyRoles.ts); else "". */
  role: string;
  /** Its type size in pixels: the biggest is usually the headline. */
  size: number;
  text: string;
  /** Its top and left, in the frame's pixels: reading order. */
  x: number;
  y: number;
}

export interface FrameCopyRequest {
  boxes: FrameBox[];
  brief: string;
  /** Target language name; empty keeps the brand's. */
  language: string;
  /** "1080×1350". */
  size: string;
}

export interface FrameVariant {
  angle: string;
  /** New words by box id. */
  texts: Record<string, string>;
}

const clamp = (value: unknown, max: number): string =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

const num = (value: unknown): number =>
  typeof value === "number" && Number.isFinite(value) ? value : 0;

export const readFrameCopyRequest = (
  body: Record<string, unknown>
): FrameCopyRequest | null => {
  const boxes = (Array.isArray(body.boxes) ? body.boxes : [])
    .slice(0, MAX_BOXES)
    .map((raw) => {
      const b = (raw ?? {}) as Record<string, unknown>;
      return {
        id: clamp(b.id, 80),
        role: isCopyRole(b.role) ? b.role : "",
        size: Math.round(num(b.size)),
        text: clamp(b.text, MAX_TEXT),
        x: Math.round(num(b.x)),
        y: Math.round(num(b.y)),
      };
    })
    .filter((b) => b.id);
  if (boxes.length === 0) {
    return null;
  }
  return {
    boxes,
    brief: clamp(body.brief, 1200),
    language: clamp(body.language, 40),
    size: clamp(body.size, 20),
  };
};

const SYSTEM = `You write the words of a social post or ad, box by box, for a brand. Reply with JSON only, no prose, no code fences:
{"variants":[{"angle":"","texts":["", ""]}]}
Rules:
- Each variant's "texts" has exactly one text per box you are given, in the same order: text 1 replaces box 1, and so on.
- Keep each box's job. Where a box says its job, follow it. Where it doesn't, tell its job from its place, size and words: the biggest is usually the headline, a short line over it a label, a short line on a button an action, a web address a handle.
- Keep each text near its box's length: a headline stays short, a button stays 2 to 4 words with a verb first, a label stays at most 5 words. A box's line count stays the same.
- A handle or web address, a date, a price, a number or a person's name stays exactly as it is unless the brief gives a new one. Never invent claims, prices, numbers, names or offers.
- Write in the brand's voice exactly as described: write like each "Say", never like each "Not", match the rhythm of its sample headlines, and speak to who it is for.
- Each variant takes a clearly different angle; "angle" says which in under 8 words.
- No emoji, no hashtags, no exclamation marks unless the voice asks for them.`;

const describe = (b: FrameBox, i: number) => {
  const job = isCopyRole(b.role) ? COPY_ROLE_NOTES[b.role] : "job not stated";
  return `${i + 1}. [${job}; ${b.size}px type, at ${b.x},${b.y}] ${JSON.stringify(b.text)}`;
};

export const frameCopyPrompt = (
  doc: BrandKitDoc,
  req: FrameCopyRequest
): string => {
  const voice = brandVoiceContext(doc);
  return [
    voice
      ? `The brand, and how it speaks:\n${voice}`
      : "Brand voice: not stated; keep it plain, specific and confident.",
    req.size ? `Size: ${req.size}px.` : "",
    `The design's text boxes, top to bottom, left to right:\n${req.boxes
      .map(describe)
      .join("\n")}`,
    req.brief ? `Brief:\n${req.brief}` : "",
    req.language
      ? `Translate every box into ${req.language}, keeping the voice, the jobs and the lengths. Return 1 variant with angle "${req.language}".`
      : `Write 3 variants${req.brief ? "" : " of what the design says now, fresher"}.`,
  ]
    .filter(Boolean)
    .join("\n\n");
};

/** The variants out of a reply: each with one text per box, or dropped. */
export const parseFrameVariants = (
  text: string,
  boxes: FrameBox[]
): FrameVariant[] => {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) {
    return [];
  }
  try {
    const json = JSON.parse(text.slice(start, end + 1)) as {
      variants?: { angle?: unknown; texts?: unknown }[];
    };
    return (json.variants ?? [])
      .filter((v) => Array.isArray(v.texts) && v.texts.length === boxes.length)
      .map((v) => ({
        angle: clamp(v.angle, 80),
        texts: Object.fromEntries(
          boxes.map((b, i) => [
            b.id,
            clamp((v.texts as unknown[])[i], MAX_TEXT) || b.text,
          ])
        ),
      }))
      .slice(0, 3);
  } catch {
    return [];
  }
};

export const writeFrameCopy = async (
  doc: BrandKitDoc,
  req: FrameCopyRequest
): Promise<FrameVariant[]> => {
  const reply = await describeWithClaude(
    doc.onBrand.slice(0, 3),
    SYSTEM,
    frameCopyPrompt(doc, req)
  );
  const variants = parseFrameVariants(reply, req.boxes);
  if (variants.length === 0) {
    throw new Error("The words came back in a shape the editor can't use");
  }
  return variants;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The brand-kits action: the kit's words for a design, or why not. */
export const frameCopyFor = async (
  sql: ReturnType<typeof getSql>,
  body: Record<string, unknown>
): Promise<{ body: Record<string, unknown>; status: number }> => {
  const kitId = String(body.kitId ?? "");
  const kit = UUID.test(kitId) ? await loadKit(sql, kitId) : null;
  if (!kit) {
    return { body: { error: "That brand kit wasn't found" }, status: 404 };
  }
  const req = readFrameCopyRequest(body);
  if (!req) {
    return { body: { error: "The design has no text" }, status: 400 };
  }
  try {
    return {
      body: { variants: await writeFrameCopy(kit.resolvedDoc, req) },
      status: 200,
    };
  } catch (e) {
    console.error("[brand-kits] frameCopy", e);
    return {
      body: {
        error:
          e instanceof Error ? e.message : "Couldn't write the words just now",
      },
      status: 502,
    };
  }
};
