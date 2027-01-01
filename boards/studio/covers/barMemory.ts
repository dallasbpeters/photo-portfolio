import { MAX_COVER_REFERENCES } from "../../../config/coverModels";
import type { NamedReference } from "./mentions";

/**
 * What the prompt bar was last left at, in this browser: where a cover
 * starts and the pictures it goes by. Its other settings are kept like any
 * Studio tool's (presets.ts), so the next cover is typed and made.
 */

/** What a cover is made from: an idea, a scene as written, or a pattern. */
export type CoverKind = "idea" | "pattern" | "scene";

export interface BarMemory {
  kind: CoverKind;
  references: NamedReference[];
}

const KEY = "studio:cover-bar";
const KINDS: readonly unknown[] = ["idea", "pattern", "scene"];

const isReference = (value: unknown): value is NamedReference => {
  const one = value as Partial<NamedReference> | null;
  return (
    typeof one?.url === "string" &&
    one.url.startsWith("https://") &&
    (one.use === "style" || one.use === "subject")
  );
};

export const readBar = (): BarMemory => {
  try {
    const raw = JSON.parse(
      localStorage.getItem(KEY) ?? "{}"
    ) as Partial<BarMemory>;
    return {
      kind: KINDS.includes(raw.kind) ? (raw.kind as CoverKind) : "scene",
      references: Array.isArray(raw.references)
        ? raw.references.filter(isReference).slice(0, MAX_COVER_REFERENCES)
        : [],
    };
  } catch {
    return { kind: "scene", references: [] };
  }
};

export const rememberBar = (bar: BarMemory): void => {
  try {
    localStorage.setItem(KEY, JSON.stringify(bar));
  } catch {
    // Private windows and full storage: the bar just starts fresh.
  }
};
