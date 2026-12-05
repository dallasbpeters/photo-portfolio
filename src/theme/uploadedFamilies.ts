import { type FontRef, parseFontRef } from "../../config/fontRef.js";

/**
 * The kit fonts uploaded to the app that this page has loaded, by family
 * name. Tools that only know a family's name (the SVG editor's text) find
 * the uploaded file through it, rather than asking Google for a face Google
 * doesn't have.
 */
const byName = new Map<string, string>();

const key = (family: string) => family.trim().toLowerCase();

/** Remembers an uploaded family's ref, when the value is one. */
export const rememberUpload = (value: unknown, ref: FontRef | null) => {
  if (ref?.source === "upload" && typeof value === "string") {
    byName.set(key(ref.family), value);
  }
};

/** The ref of an uploaded family this page has loaded, by its name. */
export const uploadedRefFor = (family: string): string | null => {
  const ref = byName.get(key(family));
  return ref && parseFontRef(ref) ? ref : null;
};
