/**
 * The transition type a move to another page carries. `app/template.tsx`
 * maps it to the `page-change` animation in `styles/view-transitions.css`.
 */
export const PAGE_TRANSITION = "page";

const QUERY_OR_HASH = /[?#]/;
const TRAILING_SLASH = /\/$/;

/** Types for a navigation from `from` to `to`: none when only the query changes. */
export const transitionTypesFor = (from: string, to: string): string[] => {
  const target = to.split(QUERY_OR_HASH, 1)[0] || from;
  // Relative and absolute addresses resolve against where the page is.
  const path = new URL(target, `https://app.invalid${from}`).pathname;
  return trimSlash(path) === trimSlash(from) ? [] : [PAGE_TRANSITION];
};

const trimSlash = (path: string): string =>
  path.length > 1 ? path.replace(TRAILING_SLASH, "") : path;
