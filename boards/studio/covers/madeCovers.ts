import { useEffect, useState } from "react";
import type { CoverAnswer } from "../../../services/coverService";
import type { StudioValues } from "../types";
import type { CoverDesign } from "./themes/coverDesign";

/**
 * The covers made in this browser, newest first. Each one was paid for, so
 * they are written down as they arrive, even when the maker was closed or
 * left for another page while they were being drawn.
 */

export interface MadeCover extends CoverAnswer {
  /** What was asked for: the idea, or the scene. */
  asked: string;
  /** Its layers, for one set in a theme: words and picture, to be edited. */
  design?: CoverDesign;
  /** A pattern's settings, in place of a file (patternCovers.ts). */
  pattern?: { palette: string[]; values: StudioValues };
  /** The size it was made for, by id (config/coverTemplates.ts). */
  size?: string;
}

const SVG_FILE = /\.svg(\?|$)/i;

/** Whether its file is an SVG, which some places won't take as it is. */
export const isSvgCover = (
  cover: Pick<MadeCover, "pattern" | "url">
): boolean => Boolean(cover.pattern) || SVG_FILE.test(cover.url);

const KEY = "studio:story-covers";
const EVENT = "studio:story-covers";
const KEEP = 24;

const isMade = (value: unknown): value is MadeCover => {
  const cover = value as Partial<MadeCover> | null;
  return (
    typeof cover?.url === "string" &&
    typeof cover.asked === "string" &&
    typeof cover.width === "number" &&
    typeof cover.height === "number"
  );
};

export const madeCovers = (): MadeCover[] => {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter(isMade) : [];
  } catch {
    return [];
  }
};

const keep = (covers: MadeCover[]): boolean => {
  try {
    localStorage.setItem(KEY, JSON.stringify(covers));
    return true;
  } catch {
    return false;
  }
};

/** The layers of one edited by hand are large; how it was made is not. */
const withoutEdits = (cover: MadeCover): MadeCover =>
  cover.design?.edited
    ? { ...cover, design: { ...cover.design, edited: undefined } }
    : cover;

const write = (covers: MadeCover[]) => {
  const kept = covers.slice(0, KEEP);
  // A full store: the older ones go back to how they were made, and the
  // newest keep their edits. A private one holds nothing, and each file is
  // still in the site's store.
  if (!keep(kept)) {
    keep(kept.map((cover, i) => (i < 3 ? cover : withoutEdits(cover))));
  }
  window.dispatchEvent(new Event(EVENT));
};

export const addCover = (cover: MadeCover): void =>
  write([cover, ...madeCovers().filter((c) => c.url !== cover.url)]);

/** Puts a cover where an earlier version of it was. */
export const replaceCover = (url: string, cover: MadeCover): void => {
  const covers = madeCovers();
  write(
    covers.some((c) => c.url === url)
      ? covers.map((c) => (c.url === url ? cover : c))
      : [cover, ...covers]
  );
};

/** Takes a cover off the list, in this browser. Its file is not deleted. */
export const dropCover = (url: string): void =>
  write(madeCovers().filter((c) => c.url !== url));

export const useMadeCovers = (): MadeCover[] => {
  const [covers, setCovers] = useState<MadeCover[]>(madeCovers);
  useEffect(() => {
    const sync = () => setCovers(madeCovers());
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);
  return covers;
};
