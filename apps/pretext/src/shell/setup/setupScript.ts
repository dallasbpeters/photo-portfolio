import { initialTopics } from "../../stages/backgroundTopics";
import {
  chapterTypes,
  defaultSetup,
  resultRows,
  type StudyFile,
  seedFiles,
  voices,
} from "../../stages/studyData";
import {
  type FindingStatus,
  type StudyState,
  seedStudy,
} from "../../stages/useStudy";
import { STUDY_TYPES } from "../ProjectDialogs";

/**
 * The first-project setup, scripted: every stage of a project asked about in
 * turn, in the order the app works through them. Answers are kept as data
 * (setupStore.ts), so the conversation is rebuilt from them and can be left
 * and picked up on any page.
 */

export type StepKind =
  | "choice"
  | "findings"
  | "form"
  | "text"
  | "topics"
  | "upload";

export interface Step {
  /** What the assistant says. `{name}` is the study's name. */
  ask: string;
  choices?: readonly string[];
  /** For uploads: which section of Data Ingestion the files go in. */
  fileCategory?: StudyFile["category"];
  id: string;
  kind: StepKind;
  label: string;
  multiline?: boolean;
  placeholder?: string;
  skippable?: boolean;
  stage: string;
}

export const STEPS: readonly Step[] = [
  {
    ask: "Hi. I'll set up your first project with you, one stage at a time; it takes a few minutes, and you can leave and come back. What's the study called? A trial or project code works well.",
    id: "name",
    kind: "text",
    label: "Project name",
    placeholder: "e.g. LMX-402 Phase II",
    stage: "Project",
  },
  {
    ask: "Thanks. What kind of study is {name}?",
    choices: STUDY_TYPES,
    id: "type",
    kind: "choice",
    label: "Study type",
    stage: "Project",
  },
  {
    ask: "What are you writing from it?",
    choices: ["Journal article", "Thesis chapter", "Conference abstract"],
    id: "manuscript",
    kind: "choice",
    label: "Manuscript",
    stage: "Project",
  },
  {
    ask: "Now Data Ingestion. Upload the analysed results: tables and figures in Word or RTF, or figure images. I'll read them as they arrive.",
    fileCategory: "results",
    id: "results",
    kind: "upload",
    label: "Results",
    stage: "Data Ingestion",
  },
  {
    ask: "And the study protocol or a synopsis of its objectives and design. It tells me what the results are measuring.",
    fileCategory: "context",
    id: "context",
    kind: "upload",
    label: "Study context",
    skippable: true,
    stage: "Data Ingestion",
  },
  {
    ask: "Anything I should know when reading them? Abbreviations, a table to ignore, a population that matters most.",
    id: "notes",
    kind: "text",
    label: "Notes for reading",
    multiline: true,
    placeholder:
      "e.g. Treat Table 3 as exploratory; ITT is the primary population.",
    skippable: true,
    stage: "Data Ingestion",
  },
  {
    ask: "From your tables I've drafted these key findings. Approve the ones that are right; rejected ones stay out of the manuscript.",
    id: "findings",
    kind: "findings",
    label: "Key findings",
    stage: "Results & Findings",
  },
  {
    ask: "For Evidence Screening, these are the background topics I'd search the literature for. Keep the ones you want.",
    id: "topics",
    kind: "topics",
    label: "Background topics",
    stage: "Evidence Screening",
  },
  {
    ask: "Last, a few choices for Manuscript Drafting.",
    id: "drafting",
    kind: "form",
    label: "Drafting",
    stage: "Manuscript Drafting",
  },
];

export const DONE_MESSAGE =
  "That's everything. Check the project, then create it: your files, findings, topics and drafting choices go in with it, and you'll start in Data Ingestion.";

/** A file as setup keeps it: what was uploaded, already read. */
export type SetupFile = Pick<StudyFile, "detail" | "name" | "size">;

export interface DraftingAnswer {
  chapterType: string;
  institution: string;
  voice: string;
}

/** Answers by step id; `null` is a skipped step, absent is not reached. */
export type Answers = Partial<{
  context: SetupFile[] | "sample" | null;
  drafting: DraftingAnswer;
  findings: Record<string, FindingStatus>;
  manuscript: string;
  name: string;
  notes: string | null;
  results: SetupFile[] | "sample";
  topics: string[];
  type: string;
}>;

export const answered = (answers: Answers, step: Step) => step.id in answers;

/** The step to ask next, or -1 when every step is answered. */
export const nextStep = (answers: Answers) =>
  STEPS.findIndex((step) => !answered(answers, step));

export const fillAsk = (step: Step, answers: Answers) =>
  step.ask.replace("{name}", answers.name ?? "the study");

/** The findings the assistant "drafts": three from the seeded results. */
export const proposedFindings = () =>
  [10, 3, 11].flatMap((index) => {
    const row = resultRows[index];
    return row
      ? [
          {
            id: `seed-finding-${row.id}`,
            label: row.label,
            text: row.finding,
          },
        ]
      : [];
  });

/** The background topics the assistant proposes. */
export const proposedTopics = () =>
  initialTopics("LMX-318").map(({ description, id, title }) => ({
    description,
    id,
    title,
  }));

export const CHAPTER_TYPES = chapterTypes;
export const VOICES = voices;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

const filesSaid = (value: SetupFile[] | "sample" | null | undefined) => {
  if (value === "sample") {
    return "Use the sample files";
  }
  if (!value) {
    return "Skip for now";
  }
  return `Uploaded ${plural(value.length, "file")}: ${value.map((f) => f.name).join(", ")}`;
};

/** What "you" said for a step, as the conversation shows it. */
export function saidFor(step: Step, answers: Answers): string {
  switch (step.id) {
    case "results":
    case "context":
      return filesSaid(answers[step.id]);
    case "notes":
      return answers.notes || "Skip for now";
    case "findings": {
      const statuses = Object.values(answers.findings ?? {});
      const yes = statuses.filter((s) => s === "approved").length;
      return `Approved ${yes}, rejected ${statuses.length - yes}`;
    }
    case "topics":
      return `Keep ${plural(answers.topics?.length ?? 0, "topic")}`;
    case "drafting": {
      const d = answers.drafting;
      const type = CHAPTER_TYPES.find((c) => c.value === d?.chapterType);
      const voice = VOICES.find((v) => v.value === d?.voice);
      return [type?.label, voice?.label, d?.institution]
        .filter(Boolean)
        .join(" · ");
    }
    default:
      return String(answers[step.id as keyof Answers] ?? "");
  }
}

const toStudyFile =
  (category: StudyFile["category"]) =>
  (file: SetupFile): StudyFile => ({
    ...file,
    category,
    id: crypto.randomUUID(),
    progress: 100,
    status: "parsed",
  });

const filesFor = (
  project: string,
  category: StudyFile["category"],
  value: SetupFile[] | "sample" | null | undefined
) => {
  if (value === "sample") {
    return seedFiles(project).filter((f) => f.category === category);
  }
  return (value ?? []).map(toStudyFile(category));
};

/** The new project's study state, from the seed with the answers laid over. */
export function studyFrom(project: string, answers: Answers): StudyState {
  const state = seedStudy(project);
  const decided = answers.findings ?? {};
  const kept = new Set(answers.topics ?? []);
  return {
    ...state,
    backgroundTopics: proposedTopics()
      .filter((topic) => kept.has(topic.id))
      .map((topic) => ({ ...topic, accepted: true })),
    files: [
      ...filesFor(project, "results", answers.results),
      ...filesFor(project, "context", answers.context),
    ],
    findings: state.findings.map((f) =>
      decided[f.id] ? { ...f, status: decided[f.id] } : f
    ),
    notes: answers.notes ?? "",
    setup: {
      ...defaultSetup,
      ...(answers.drafting
        ? {
            chapterType: answers.drafting.chapterType,
            institution: answers.drafting.institution,
            voice: answers.drafting.voice,
          }
        : {}),
    },
  };
}
