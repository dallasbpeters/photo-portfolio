import {
  articleSections,
  type PaperPassage,
  scanPassages,
} from "./paperReview";
import type { Paper } from "./studyData";
import { approvedFindings, type StudyState } from "./useStudy";

/** Pretext's scan made it; an excerpt or a selection is the reviewer's own. */
export const isSuggestion = (passage: PaperPassage) =>
  Boolean(passage.suggested) || passage.id.includes("-match-");

/**
 * A paper's passages: its suggestions, excerpts and selected text. Until
 * anything is saved for the paper, the suggestions come from a scan against
 * the approved findings, so a paper opens with them already marked.
 */
export function paperPassagesOf(
  paper: Paper,
  state: StudyState
): PaperPassage[] {
  const saved = state.paperPassages[paper.id];
  if (saved) {
    return saved;
  }
  return scanPassages(
    articleSections(paper, state),
    approvedFindings(state),
    state.backgroundTopics.filter((t) => t.accepted)
  );
}

const SPACE = /\s/;
const SPACES = /\s+/g;

/**
 * Where `needle` sits in `haystack`, ignoring white space. Text selected in
 * the reader loses the line breaks around citation numbers, so an exact
 * search would miss it.
 */
export function findLoose(haystack: string, needle: string) {
  const positions: number[] = [];
  let squeezed = "";
  for (let index = 0; index < haystack.length; index += 1) {
    const char = haystack.charAt(index);
    if (!SPACE.test(char)) {
      positions.push(index);
      squeezed += char;
    }
  }
  const target = needle.replace(SPACES, "");
  const at = target ? squeezed.indexOf(target) : -1;
  if (at < 0) {
    return null;
  }
  return { end: positions[at + target.length - 1] + 1, start: positions[at] };
}
