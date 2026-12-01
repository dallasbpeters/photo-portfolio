import { manuscriptSections } from "./studyData";
import {
  approvedFindings,
  type ReviewCategory,
  type ReviewComment,
  type ReviewLetter,
  type ReviewRound,
  type StudyState,
} from "./useStudy";

/** A round holds up to 10 letters and 50 comments, as the manual says. */
export const MAX_LETTERS = 10;
export const MAX_COMMENTS = 50;

export const CATEGORY_LABELS: Record<ReviewCategory, string> = {
  answer: "Answer available",
  input: "Input required",
  work: "Additional work",
};

export const GENERAL_SECTION = "general";

export const sectionOptions = [
  { label: "Whole manuscript", value: GENERAL_SECTION },
  ...manuscriptSections.map((m) => ({ label: m.title, value: m.id })),
];

export const sectionTitle = (id: string) =>
  sectionOptions.find((o) => o.value === id)?.label ?? "Whole manuscript";

/** The decision letter the demo offers, so the flow can be tried at once. */
export const SAMPLE_LETTER = `Reviewer 1

1. The Methods do not say how the IC50 values were estimated. Please state the curve-fitting model and the software used.

2. The selectivity for PIK3CA-mutant lines is the central result. Please report confidence intervals for the IC50 ratios in the Results table.

3. The synergy with fulvestrant is interesting, but a second synergy model (for example Loewe additivity) would show the finding does not depend on the Bliss model alone.

Reviewer 2

1. The Discussion should compare the selectivity with that reported for alpelisib and other isoform-selective PI3K inhibitors.

2. Please clarify whether the cell lines were authenticated and tested for mycoplasma, and when.

3. The Chapter Summary repeats the Results almost word for word. Please shorten it to the main conclusions.`;

const NUMBERED = /^\s*(\d+)[.)]\s+/;
const REVIEWER =
  /^\s*(reviewer\s*#?\s*\d+|editor|referee\s*#?\s*\d+)\s*:?\s*$/i;
const PARAGRAPH = /\n\s*\n/;
const TRAILING_COLON = /:\s*$/;
const SECTION_WORDS: [string, RegExp][] = [
  [
    "methods",
    /method|model|software|assay|authenticat|mycoplasma|protocol|statistic/i,
  ],
  ["results", /result|table|figure|interval|data|ic50/i],
  ["discussion", /discussion|compare|literature|interpret|limitation/i],
  ["introduction", /introduction|background|rationale/i],
  ["summary", /summary|conclusion|abstract/i],
];
const WORK =
  /second|additional|further|new (analysis|experiment)|validate|replicate|would show/i;
const INPUT =
  /clarify whether|confirm whether|when\b|who\b|please state whether/i;

const newId = () => crypto.randomUUID();

export function suggestSection(text: string) {
  return (
    SECTION_WORDS.find(([, words]) => words.test(text))?.[0] ?? GENERAL_SECTION
  );
}

/** Splits each letter into comments and notes who raised each one. */
export function extractComments(letters: ReviewLetter[]): ReviewComment[] {
  const comments: ReviewComment[] = [];
  for (const letter of letters) {
    let reviewer = letter.name;
    let current: string[] = [];
    const flush = () => {
      const text = current.join(" ").replace(NUMBERED, "").trim();
      if (text) {
        comments.push({
          approved: false,
          change: "",
          guidance: "",
          id: newId(),
          letterId: letter.id,
          omitted: false,
          reply: "",
          reviewer,
          section: suggestSection(text),
          sources: [],
          text,
        });
      }
      current = [];
    };
    for (const block of letter.text.split(PARAGRAPH)) {
      const line = block.trim();
      if (!line) {
        continue;
      }
      if (REVIEWER.test(line)) {
        flush();
        reviewer = line.replace(TRAILING_COLON, "");
        continue;
      }
      flush();
      current.push(line);
    }
    flush();
  }
  return comments.slice(0, MAX_COMMENTS);
}

/**
 * Triage and draft reply: sets the category and drafts a reply from the
 * approved findings and the author's guidance. A demo stand-in for the
 * model, so the wording is deliberately plain.
 */
export function triage(
  comment: ReviewComment,
  state: StudyState
): Pick<ReviewComment, "category" | "reply" | "change" | "sources"> {
  let category: ReviewCategory = "answer";
  if (WORK.test(comment.text)) {
    category = "work";
  } else if (INPUT.test(comment.text)) {
    category = "input";
  }
  const where = sectionTitle(comment.section);
  const place =
    comment.section === GENERAL_SECTION ? "the manuscript" : `the ${where}`;
  const sources = approvedFindings(state)
    .slice(0, 2)
    .map((f) => f.label);
  const position = comment.guidance.trim();
  const opening = "We thank the reviewer for this comment.";
  let reply = `${opening} ${position ? `${position} ` : ""}We will revise ${place} to address it directly.`;
  if (category === "work") {
    reply = `${opening} ${position || "We agree this needs further work."} We will report the outcome in ${place} of the revised manuscript.`;
  } else if (category === "input") {
    reply = `${opening} ${position || "[Author team: add the details the reviewer asks for.]"} We will state this in ${place}.`;
  }
  return {
    category,
    change: `${where}: address this comment (${comment.reviewer}).`,
    reply,
    sources: category === "answer" ? sources : [],
  };
}

/** Comments that go in the letter. */
export const included = (round: ReviewRound) =>
  round.comments.filter((c) => !c.omitted);

export const readyForLetter = (round: ReviewRound) =>
  round.confirmed &&
  included(round).length > 0 &&
  included(round).every((c) => c.approved && c.reply.trim());

/** Introduction, the approved replies word for word by reviewer, closing. */
export function compileLetter(round: ReviewRound) {
  const lines = ["Dear Editor,", ""];
  if (round.title.trim()) {
    lines.push(`Manuscript: ${round.title.trim()}`, "");
  }
  lines.push(
    "Thank you for the opportunity to revise our manuscript. We are grateful to the reviewers for their careful reading. Each comment is answered below, and the manuscript will be revised as described.",
    ""
  );
  const reviewers = [...new Set(included(round).map((c) => c.reviewer))];
  for (const reviewer of reviewers) {
    lines.push(reviewer, "");
    included(round)
      .filter((c) => c.reviewer === reviewer)
      .forEach((c, index) => {
        lines.push(
          `Comment ${index + 1}: ${c.text}`,
          "",
          `Response: ${c.reply.trim()}`,
          ""
        );
      });
  }
  lines.push(
    "We hope the revised manuscript is now suitable for publication.",
    "",
    "Yours sincerely,",
    "The authors"
  );
  return lines.join("\n");
}

/** Approved replies that promise a change, grouped by section. */
export function changesBySection(round: ReviewRound) {
  return sectionOptions
    .map((section) => ({
      changes: included(round).filter(
        (c) => c.approved && c.change.trim() && c.section === section.value
      ),
      section,
    }))
    .filter((group) => group.changes.length);
}

export function newRound(
  number: number,
  title: string,
  notes: string
): ReviewRound {
  return {
    comments: [],
    confirmed: false,
    letters: [],
    notes,
    number,
    startedAt: new Date().toISOString(),
    title,
  };
}

export const newLetter = (name: string, text: string): ReviewLetter => ({
  id: newId(),
  name,
  text,
});

export const typedComment = (letterId: string): ReviewComment => ({
  approved: false,
  change: "",
  guidance: "",
  id: newId(),
  letterId,
  omitted: false,
  reply: "",
  reviewer: "Reviewer 1",
  section: GENERAL_SECTION,
  sources: [],
  text: "",
  typed: true,
});
