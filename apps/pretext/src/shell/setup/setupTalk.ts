import {
  type Answers,
  CHAPTER_TYPES,
  STEPS,
  type Step,
  saidFor,
} from "./setupScript";

const VOICE_SAID: Record<string, string> = {
  "first-person": "the first person (\u201cI\u201d)",
  "first-plural": "the first person plural (\u201cwe\u201d)",
  passive: "the passive voice (\u201cthis study\u201d)",
};

/**
 * What the scripted assistant says around the questions: an opening, a word
 * on each answer, a line as each stage begins, and replies to what's typed
 * in the chat bar. A real model will say its own; the shape stays.
 */

export const OPENING =
  "Hi, I'm the Pretex[t] assistant. I'll set up your first project with you, in the order the app works: the project, your data, the key findings, the literature, then the draft. It takes about five minutes. Leave whenever you like; I'll be in the corner of every page, at the same question.";

/** Said as each stage begins, before its first question. */
const STAGE_INTROS: Record<string, string> = {
  "Data Ingestion":
    "Next, Data Ingestion: the files everything else is built from. Nothing leaves your project, and you can add more later.",
  "Evidence Screening":
    "Now the literature. I'll search for papers on the topics you keep, and screen them for you to check.",
  "Manuscript Drafting": "Nearly there.",
  "Results & Findings":
    "I've read everything. Before any writing, I want to agree what the data shows.",
};

const STUDY_GUIDES: Record<string, string> = {
  "Observational cohort": "STROBE",
  "Randomised controlled trial": "CONSORT",
  "Systematic review": "PRISMA",
};

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** A word on the answer just given. */
export function acknowledge(step: Step, answers: Answers): string {
  switch (step.id) {
    case "name":
      return `${answers.name}: good. That's the project's name; you can change it later.`;
    case "type": {
      const guide = STUDY_GUIDES[answers.type ?? ""];
      return guide
        ? `${answers.type}. I'll follow ${guide} for what the draft has to report.`
        : `${answers.type}, noted. That tells me how to read the results.`;
    }
    case "manuscript":
      return `A ${String(answers.manuscript).toLowerCase()}. I'll shape the sections and the length to suit.`;
    case "results":
      return answers.results === "sample"
        ? "I've read the sample files: 5 tables and 7 figures from the cell-line work. Three need a second look, and I'll show you where."
        : `I've read ${count(answers.results?.length ?? 0, "file")}. Everything parsed.`;
    case "context":
      return answers.context
        ? "That helps. The primary end point is IC50 by genotype, so I'll treat the combination and apoptosis results as secondary."
        : "No protocol for now. I'll work from the results alone and flag anything I can't place.";
    case "notes":
      return answers.notes
        ? "Thanks. I'll read the tables with that in mind."
        : "No notes. That's fine.";
    case "findings": {
      const kept = Object.values(answers.findings ?? {}).filter(
        (s) => s === "approved"
      ).length;
      return kept
        ? `${count(kept, "finding")} approved. They become the spine of the Results section.`
        : "None approved yet. You can add findings later in Results & Findings.";
    }
    case "topics":
      return `${count(answers.topics?.length ?? 0, "topic")} kept. I'll search for papers on those.`;
    case "drafting": {
      const d = answers.drafting;
      const chapter =
        CHAPTER_TYPES.find((c) => c.value === d?.chapterType)?.label.split(
          " ("
        )[0] ?? "Chapter";
      const voice = VOICE_SAID[d?.voice ?? ""] ?? "your chosen voice";
      const where = d?.institution ? `, for ${d.institution}` : "";
      return `${chapter}, in ${voice}${where}. I'll draft to that.`;
    }
    default:
      return `Saved: ${saidFor(step, answers)}.`;
  }
}

/** The line that starts a stage, if this step is its first. */
export const stageIntro = (step: Step): string | null => {
  const first = STEPS.find((s) => s.stage === step.stage);
  return first === step ? (STAGE_INTROS[step.stage] ?? null) : null;
};

const SKIP = /\b(skip|later|don'?t have|no file)\b/i;
const WHY = /\b(why|what for|what is|what's|purpose|explain|mean)\b/i;
const HELP = /\b(help|how|stuck|confus)/i;

/** A reply to something typed while a question is open. */
export function replyTo(text: string, step: Step | null): string {
  if (!step) {
    return "That's everything for setup. Check the project on the left, then create it; you can change any answer first.";
  }
  if (SKIP.test(text)) {
    return step.skippable
      ? "You can skip this one: choose Skip and we'll move on. You can add it later."
      : `This one I need before we go on. ${step.why}`;
  }
  if (WHY.test(text) || HELP.test(text)) {
    return step.why;
  }
  return `I'm following a script in this demo, so I can't take that up properly yet. Here's why I'm asking: ${step.why}`;
}
