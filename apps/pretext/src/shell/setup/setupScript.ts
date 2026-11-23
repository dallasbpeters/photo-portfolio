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
  /** Why it's asked: the answer when someone asks the assistant. */
  why: string;
}

export const STEPS: readonly Step[] = [
  {
    ask: "What's the study called? A trial or project code works well.",
    id: "name",
    kind: "text",
    label: "Project name",
    placeholder: "e.g. LMX-402 Phase II",
    stage: "Project",
    why: "The name is how the project shows in your list and on everything it exports. A trial or study code is usually clearest, and you can rename it later.",
  },
  {
    ask: "What kind of study is {name}?",
    choices: STUDY_TYPES,
    id: "type",
    kind: "choice",
    label: "Study type",
    stage: "Project",
    why: "The study type decides how I read the results: what counts as the primary end point, and which reporting checklist the draft follows.",
  },
  {
    ask: "And what are you writing from it?",
    choices: ["Journal article", "Thesis chapter", "Conference abstract"],
    id: "manuscript",
    kind: "choice",
    label: "Manuscript",
    stage: "Project",
    why: "The manuscript sets the sections, the length, and how much background I go looking for.",
  },
  {
    ask: "Upload the analysed results: tables and figures in Word or RTF, or figure images. Drop them in, or use the + below. I'll read them as they arrive.",
    fileCategory: "results",
    id: "results",
    kind: "upload",
    label: "Results",
    stage: "Data Ingestion",
    why: "These are the numbers the manuscript reports. I read every table and figure and note what each one shows, so nothing is written that the data doesn't support.",
  },
  {
    ask: "Now the study protocol, or a synopsis of its objectives and design.",
    fileCategory: "context",
    id: "context",
    kind: "upload",
    label: "Study context",
    skippable: true,
    stage: "Data Ingestion",
    why: "The protocol tells me what the study set out to measure, so I can tell a primary result from an exploratory one and catch numbers that don't match the plan.",
  },
  {
    ask: "Anything I should know when reading them? Abbreviations, a table to treat with care, the population that matters most. Type it below, or skip.",
    id: "notes",
    kind: "text",
    label: "Notes for reading",
    multiline: true,
    placeholder:
      "e.g. Treat Table 3 as exploratory; ITT is the primary population.",
    skippable: true,
    stage: "Data Ingestion",
    why: "Notes change how I read a table: which population is primary, what an abbreviation means, what to treat as exploratory.",
  },
  {
    ask: "From your tables I've drafted these key findings. Approve the ones that are right; rejected ones stay out of the manuscript.",
    id: "findings",
    kind: "findings",
    label: "Key findings",
    stage: "Results & Findings",
    why: "Key findings are the claims the draft will make. Approving one means you stand behind it; I won't write a result you've rejected.",
  },
  {
    ask: "These are the background topics I'd search the literature for. Keep the ones you want.",
    id: "topics",
    kind: "topics",
    label: "Background topics",
    stage: "Evidence Screening",
    why: "Background topics are what I search the literature for, to write the introduction and to set your results against other work in the discussion.",
  },
  {
    ask: "Last, a few choices about the draft itself.",
    id: "drafting",
    kind: "form",
    label: "Drafting",
    stage: "Manuscript Drafting",
    why: "These set the shape and the voice of the draft. You can change them later, in Manuscript Drafting.",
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
