import { createContext } from "react";
import {
  BREAKPOINT_BELOW,
  type Breakpoint,
  type NarrowBreakpoint,
} from "../../../config/pageRoute.js";

/**
 * The width the builder shows the page at: Desktop, Tablet or Phone. The
 * builder draws the page shrunk to its zoom, so a section can't measure
 * itself to know; it reads this and draws that width's own settings. Null
 * on a published page, where the CSS reads the real width.
 */
export const PageView = createContext<Breakpoint | null>(null);

/** The view a page this wide is. */
export const viewOfWidth = (width: number): Breakpoint => {
  if (width < BREAKPOINT_BELOW.phone) {
    return "phone";
  }
  return width < BREAKPOINT_BELOW.tablet ? "tablet" : "desktop";
};

/**
 * A setting at a view: its own there, else the next wider one's (a phone
 * takes tablet's), else desktop's. The same order the CSS uses.
 */
export const valueAtView = <T>(
  desktop: T,
  at: Partial<Record<NarrowBreakpoint, T>> | undefined,
  view: Breakpoint
): T => {
  if (view === "desktop") {
    return desktop;
  }
  const tablet = at?.tablet ?? desktop;
  return view === "phone" ? (at?.phone ?? tablet) : tablet;
};
