import { useCallback, useEffect, useState } from "react";
import { projects, useProjects } from "../navigation";
import { type BackgroundTopic, initialTopics } from "./backgroundTopics";
import {
  hasArticleText,
  type PaperPassage,
  type PaperSource,
} from "./paperReview";
import { seedSourceUpdates } from "./sourceUpdates";
import {
  aiDrafts,
  DRAFTED_WORDS,
  type DraftingSetup,
  defaultSetup,
  fileSections,
  manuscriptSections,
  manuscriptsFor,
  type Paper,
  type PaperStatus,
  papers,
  type ResultCategory,
  raResults,
  resultById,
  resultRows,
  type SectionId,
  type StudyFile,
  seedFiles,
  wordCount,
} from "./studyData";
import { paperCatalog, type SearchEntry } from "./topicEvidence";

export interface EvidenceLink {
  findingId: string;
  id: string;
  paperId: string;
  passageId: string;
}

export type FindingStatus = "approved" | "pending" | "rejected";

/**
 * Who wrote a finding (Vin #126). "ai": drafted by AI from the study results
 * and not edited by a person; "edited": drafted by AI, then edited by a
 * person; "person": written by a person. Absent on seeded and earlier saved
 * findings, which are AI drafts.
 */
export type FindingOrigin = "ai" | "edited" | "person";

export const findingOrigin = (finding: {
  origin?: FindingOrigin;
}): FindingOrigin => finding.origin ?? "ai";

export interface GeneratedFinding {
  id: string;
  /** Key findings go on to literature screening; off keeps it in the
   *  Results only. Absent means key, so earlier approvals still carry. */
  key?: boolean;
  origin?: FindingOrigin;
  resultId: string;
  status: FindingStatus;
  text: string;
}

export interface StudyState {
  backgroundTopics: BackgroundTopic[];
  backgroundTopicsVersion: 1;
  /** Per stage: has the reviewer marked it complete? */
  done: boolean[];
  excluded: string[];
  favouritePapers: string[];
  figureLinks: Record<string, string>;
  files: StudyFile[];
  findings: GeneratedFinding[];
  /** Sections whose text was generated at some point (Provenance.tsx). */
  generatedSections?: SectionId[];
  interpretations: Record<string, string>;
  knownPapers: Paper[];
  linkedFigures: string[];
  links: EvidenceLink[];
  /** The manuscript open in Manuscript Drafting. */
  manuscriptId: string;
  /** Additional instructions entered at ingestion. */
  notes: string;
  originalEvidenceTopic: string;
  paperPassages: Record<string, PaperPassage[]>;
  paperSources: Record<string, PaperSource>;
  paperStatus: Record<string, PaperStatus>;
  /** Shortlisted papers whose full text has been read. */
  readPapers: string[];
  removedReviewPapers: string[];
  resolved: string[];
  resultCategories: Record<string, ResultCategory>;
  resultLabels: Record<string, string>;
  resultOrder: string[];
  /** The open Reviewer Response round, once one is started. */
  review?: ReviewRound;
  reviewed: string[];
  searchLog: SearchEntry[];
  /** Each drafted section's sources as they were when it was written. */
  sectionSources?: Partial<Record<SectionId, Record<string, string>>>;
  sections: Record<SectionId, string>;
  setup: DraftingSetup;
  /** Optional ingestion steps passed over (IngestionGuide), by step id. */
  skippedSteps?: string[];
  /** Incorporate or Ignore, per source update (sourceUpdates.ts). */
  sourceDecisions?: Record<string, "ignore" | "incorporate">;
  /** The demo's sample source updates were added (sourceUpdates.ts). */
  sourceUpdatesSeeded?: boolean;
  submitted: boolean;
  topicEvidence: Record<string, Record<string, PaperStatus>>;
}

/** Triage categories, as the manual names them. */
export type ReviewCategory = "answer" | "work" | "input";

export interface ReviewLetter {
  id: string;
  name: string;
  text: string;
}

export interface ReviewComment {
  approved: boolean;
  category?: ReviewCategory;
  /** Internal note of the manuscript change; never printed in the letter. */
  change: string;
  guidance: string;
  id: string;
  letterId: string;
  /** Left out of the response letter. */
  omitted: boolean;
  /** The reply as it was before the last rework, for Restore. */
  previousReply?: string;
  reply: string;
  reviewer: string;
  section: string;
  sources: string[];
  text: string;
  /** Typed in by the author rather than extracted from a letter. */
  typed?: boolean;
}

export interface ReviewRound {
  comments: ReviewComment[];
  /** Comments confirmed: triage is open and the list is final. */
  confirmed: boolean;
  /** The compiled response letter, once generated. */
  letter?: string;
  /** A reply changed after the letter was generated. */
  letterStale?: boolean;
  letters: ReviewLetter[];
  notes: string;
  number: number;
  startedAt: string;
  title: string;
}

export type UpdateStudy = (change: (state: StudyState) => StudyState) => void;

const STORAGE_PREFIX = "pretext-study-v2:";
const STAGE_COUNT = 5;

const emptySections = () =>
  Object.fromEntries(manuscriptSections.map((s) => [s.id, ""])) as Record<
    SectionId,
    string
  >;

const initialPaperStatus = () =>
  Object.fromEntries(papers.map((p) => [p.id, p.status])) as Record<
    string,
    PaperStatus
  >;

const initialResultCategories = () =>
  Object.fromEntries(resultRows.map((row) => [row.id, row.category])) as Record<
    string,
    ResultCategory
  >;

const initialStatuses: FindingStatus[] = [
  "approved",
  "approved",
  "rejected",
  "pending",
  "pending",
  "pending",
  "pending",
  "pending",
];

const initialFindings = (): GeneratedFinding[] =>
  [10, 3, 11, 7, 2, 5, 0, 4].map((index, position) => ({
    id: `seed-finding-${resultRows[index].id}`,
    resultId: resultRows[index].id,
    status: initialStatuses[position],
    text: resultRows[index].finding,
  }));

/**
 * A result is reviewed once one of its findings is approved or rejected:
 * deciding on the finding is the review, so there is no separate mark.
 */
export const isReviewed = (state: StudyState, id: string) =>
  !state.excluded.includes(id) &&
  state.findings.some((f) => f.resultId === id && f.status !== "pending");

export const approvedFindings = (state: StudyState) =>
  state.findings
    .filter(
      (f) =>
        f.status === "approved" &&
        f.key !== false &&
        !state.excluded.includes(f.resultId)
    )
    .map((f) => ({
      id: f.id,
      label: f.text,
      origin: findingOrigin(f),
      resultId: f.resultId,
    }));

/** Seeds a project at the step its dashboard row says it is on. */
export function seedStudy(project: string): StudyState {
  const row = projects.find((p) => p.id === project);
  const finished = row?.progress === 100;
  const step = finished ? STAGE_COUNT + 1 : (row?.step ?? 1);
  const past = (stage: number) => stage < step - 1;
  const state: StudyState = {
    backgroundTopics: initialTopics(project),
    backgroundTopicsVersion: 1,
    done: Array.from({ length: STAGE_COUNT }, (_, i) => past(i)),
    excluded: [],
    favouritePapers: [],
    figureLinks: { "result-10": "result-3", "result-11": "result-4" },
    files: seedFiles(project),
    findings: initialFindings(),
    interpretations: {},
    knownPapers: [],
    linkedFigures: ["result-10", "result-11"],
    links: [],
    manuscriptId: manuscriptsFor(project)[0].id,
    notes: "",
    originalEvidenceTopic: "",
    paperPassages: {},
    paperSources: {},
    paperStatus: initialPaperStatus(),
    readPapers: [],
    removedReviewPapers: [],
    resolved: [],
    resultCategories: initialResultCategories(),
    resultLabels: {},
    resultOrder: [7, 8, 9, 10, 11, 2, 5, 0, 1, 3, 4, 6].map(
      (i) => resultRows[i].id
    ),
    reviewed: [],
    searchLog: [],
    sections: emptySections(),
    setup: { ...defaultSetup },
    submitted: finished,
    topicEvidence: {},
  };
  if (project === "RA DMARD Vin Thesis") {
    state.resultOrder = raResults.map((r) => r.id);
    state.findings = raResults.map((r) => ({
      id: `seed-finding-${r.id}`,
      resultId: r.id,
      status: "approved",
      text: r.finding,
    }));
    state.resultCategories = Object.fromEntries(
      raResults.map((r) => [r.id, r.category])
    );
    state.reviewed = [...state.resultOrder];
    state.figureLinks = {};
    state.linkedFigures = [];
    state.files[0].detail = `Parsed ${raResults.length} tables`;
  } else if (past(1) || project === "LMX-318") {
    // Past Results & Findings: every result has a decided finding. Findings
    // added here stay out of the key set, so what carries forward is unchanged.
    state.findings = resultRows.map((r) => {
      const seeded = state.findings.find((f) => f.resultId === r.id);
      if (seeded && seeded.status !== "pending") {
        return seeded;
      }
      return {
        id: seeded?.id ?? `seed-finding-${r.id}`,
        key: false,
        resultId: r.id,
        status: "approved" as const,
        text: r.finding,
      };
    });
    state.reviewed = resultRows.map((r) => r.id);
    state.resolved = resultRows.filter((r) => r.issue).map((r) => r.id);
  }
  if (past(2)) {
    state.paperStatus = {
      ...state.paperStatus,
      "p-andre": "shortlisted",
      "p-bosch": "shortlisted",
      "p-fritsch": "shortlisted",
      "p-garnett": "excluded",
      "p-ianevski": "reviewed",
      "p-rugo": "excluded",
    };
  }
  if (past(3)) {
    state.readPapers = ["p-andre", "p-bosch", "p-fritsch"];
    state.links = [
      {
        findingId: state.findings[0].id,
        id: "seed-link-1",
        paperId: "p-fritsch",
        passageId: "p-fritsch-results",
      },
      {
        findingId: state.findings[1].id,
        id: "seed-link-2",
        paperId: "p-bosch",
        passageId: "p-bosch-discussion",
      },
    ];
    state.interpretations = {
      [state.findings[0].id]:
        "Our selectivity for PIK3CA-mutant lines agrees with Fritsch et al.",
    };
  }
  if (finished) {
    state.sections = { ...aiDrafts };
    Object.assign(state, seedSourceUpdates(state));
  }
  state.originalEvidenceTopic =
    (
      state.findings.find((f) => f.resultId === "ra-4.15") ??
      approvedFindings(state)[0]
    )?.id ?? "project";
  return state;
}

function restoreTopics(
  saved: (BackgroundTopic | string)[] | undefined,
  initial: BackgroundTopic[]
) {
  const custom = (saved ?? []).flatMap((topic) =>
    typeof topic === "string"
      ? [
          {
            accepted: true,
            description: "",
            id: crypto.randomUUID(),
            title: topic,
          },
        ]
      : [topic]
  );
  return [
    ...initial.filter(
      (topic) => !custom.some((item) => item.title === topic.title)
    ),
    ...custom,
  ];
}

function load(project: string, storageKey: string): StudyState {
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<StudyState> &
        Pick<StudyState, "files" | "reviewed" | "excluded" | "resolved">;
      // An upload cannot survive a reload; settle any that were in flight.
      saved.files = saved.files.map((f) =>
        f.status === "uploading"
          ? { ...f, detail: "Upload interrupted", progress: 0, status: "error" }
          : f
      );
      const seeded = seedStudy(project);
      const knownIds = resultById;
      if (!saved.resultOrder) {
        const migrateIds = (ids: string[]) =>
          ids.map((id) => {
            const index = Number(id.replace("result-", ""));
            return index >= 5 && index <= 9 ? `result-${index + 2}` : id;
          });
        saved.reviewed = migrateIds(saved.reviewed);
        saved.excluded = migrateIds(saved.excluded);
        saved.resolved = migrateIds(saved.resolved);
      }
      const savedOrder = (saved.resultOrder ?? []).filter((id) =>
        knownIds.has(id)
      );
      const missingIds = seeded.resultOrder.filter(
        (id) => !savedOrder.includes(id)
      );
      return {
        ...seeded,
        ...saved,
        backgroundTopics:
          saved.backgroundTopicsVersion === 1
            ? (saved.backgroundTopics ?? [])
            : restoreTopics(saved.backgroundTopics, seeded.backgroundTopics),
        findings: [
          ...(saved.findings ?? seeded.findings),
          ...seeded.findings.filter(
            (f) =>
              saved.findings &&
              missingIds.includes(f.resultId) &&
              !saved.findings.some((old) => old.id === f.id)
          ),
        ],
        linkedFigures: saved.linkedFigures ?? seeded.linkedFigures,
        resultCategories: {
          ...seeded.resultCategories,
          ...(saved.resultCategories ?? {}),
        },
        resultOrder: [...savedOrder, ...missingIds],
        reviewed: [
          ...new Set([
            ...saved.reviewed,
            ...seeded.reviewed.filter((id) => missingIds.includes(id)),
          ]),
        ],
        sections: { ...seeded.sections, ...(saved.sections ?? {}) },
        setup: { ...seeded.setup, ...(saved.setup ?? {}) },
      };
    }
  } catch {
    // Storage unavailable or corrupt: start from the seed.
  }
  return seedStudy(project);
}

/** Writes a project's study state before it is first opened (setup). */
export function saveStudy(
  accountId: string,
  project: string,
  state: StudyState
) {
  try {
    localStorage.setItem(
      `${STORAGE_PREFIX}${accountId}:${project}`,
      JSON.stringify(state)
    );
  } catch {
    // Storage unavailable: the project opens from its seed instead.
  }
}

/** Study state for one project, kept in memory and mirrored to localStorage. */
export function useStudy(project: string) {
  const { accountId } = useProjects();
  const storageKey = `${STORAGE_PREFIX}${accountId}:${project}`;
  const [state, setState] = useState(() => load(project, storageKey));
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      // Private mode or quota: the demo still works in memory.
    }
  }, [storageKey, state]);
  const update: UpdateStudy = useCallback((change) => setState(change), []);
  const reset = useCallback(() => setState(seedStudy(project)), [project]);
  return { reset, state, update };
}

/* ---------- derived values ---------- */

export const requiredProvided = (s: StudyState) =>
  fileSections
    .filter((section) => section.required)
    .every((section) =>
      s.files.some((f) => f.category === section.id && f.status === "parsed")
    );

export const uploading = (s: StudyState) =>
  s.files.some((f) => f.status === "uploading");

export const openIssues = (s: StudyState) =>
  resultRows.filter(
    (r) =>
      s.resultOrder.includes(r.id) &&
      r.issue &&
      !s.resolved.includes(r.id) &&
      !s.excluded.includes(r.id) &&
      !isReviewed(s, r.id)
  );

export const shortlisted = (s: StudyState) =>
  paperCatalog(s).filter(
    (p) =>
      s.paperStatus[p.id] === "shortlisted" ||
      Object.values(s.topicEvidence).some(
        (scope) => scope[p.id] === "shortlisted"
      )
  );

export const reviewPapers = (s: StudyState) =>
  shortlisted(s).filter((p) => !s.removedReviewPapers.includes(p.id));

/** A paper with at least one passage linked to a finding or topic. */
export const paperLinked = (state: StudyState, paperId: string) =>
  state.links.some((l) => l.paperId === paperId);

/**
 * Where a paper stands in Full Text Review. There is no "Mark reviewed"
 * action (dropped by Vin): a paper counts as reviewed once a passage from
 * it is linked.
 */
export function fullTextReviewStatus(state: StudyState, paper: Paper) {
  if (paperLinked(state, paper.id)) {
    return "reviewed";
  }
  if (!hasArticleText(paper, state)) {
    return "needs-full-text";
  }
  return paper.status === "needs-attention"
    ? "needs-attention"
    : "ready-to-review";
}

const TRIAGED: PaperStatus[] = ["reviewed", "shortlisted", "excluded"];

export const draftedSections = (s: StudyState) =>
  manuscriptSections.filter(
    (m) => wordCount(s.sections[m.id]) >= DRAFTED_WORDS
  );

/** What each stage produces, counted: how much of it is done, of how much. */
export function stageCounts(
  s: StudyState,
  stage: number
): { done: number; of: number; unit: string } {
  switch (stage) {
    case 0:
      return {
        done: fileSections.filter((section) =>
          s.files.some(
            (f) => f.category === section.id && f.status === "parsed"
          )
        ).length,
        of: fileSections.length,
        unit: "document sets provided",
      };
    case 1: {
      const active = s.resultOrder.filter((id) => !s.excluded.includes(id));
      return {
        done: active.filter((id) => isReviewed(s, id)).length,
        of: active.length,
        unit: "results reviewed",
      };
    }
    case 2: {
      const statuses = [
        s.paperStatus,
        ...Object.values(s.topicEvidence),
      ].flatMap((scope) => Object.values(scope));
      return {
        done: statuses.filter((status) => TRIAGED.includes(status)).length,
        of: statuses.length,
        unit: "papers screened",
      };
    }
    case 3: {
      // Interpretations carry on into drafting, not papers (Vin #190).
      const keys = approvedFindings(s);
      return {
        done: keys.filter((f) => hasInterpretation(s, f.id)).length,
        of: keys.length,
        unit: "Key findings with an Interpretation",
      };
    }
    default:
      return {
        done: draftedSections(s).length,
        of: manuscriptSections.length,
        unit: "sections drafted",
      };
  }
}

/** A stage's deliverable in X of Y form, e.g. "4 of 4 papers read". */
export const stageDeliverable = (s: StudyState, stage: number): string => {
  const { done, of, unit } = stageCounts(s, stage);
  return `${done} of ${of} ${unit}`;
};

/** 0-100 for each stage. */
export function stageProgress(s: StudyState, stage: number): number {
  if (s.done[stage]) {
    return 100;
  }
  const { done, of } = stageCounts(s, stage);
  return of ? Math.round((done / of) * 100) : 0;
}

/** Why a stage cannot be marked complete yet, or null when it can. */
export function stageBlocker(s: StudyState, stage: number): string | null {
  switch (stage) {
    case 0:
      if (uploading(s)) {
        return "Wait for uploads to finish.";
      }
      return requiredProvided(s)
        ? null
        : "Provide Study Results and Study Context first.";
    case 1:
      if (openIssues(s).length) {
        return `Resolve ${openIssues(s).length} parsing issue(s) first.`;
      }
      return stageProgress(s, 1) === 100
        ? null
        : "Approve or reject a finding for every included result first.";
    case 2:
      return shortlisted(s).length
        ? null
        : "Shortlist at least one paper first.";
    case 3:
      // Only interpretations go on to drafting, so only they decide
      // whether the stage can be completed (Vin #190).
      return approvedFindings(s).some((f) => hasInterpretation(s, f.id))
        ? null
        : "Draft an Interpretation for at least one Key finding first.";
    default:
      return draftedSections(s).length === manuscriptSections.length
        ? null
        : `Draft every section (${DRAFTED_WORDS}+ words each) first.`;
  }
}

/** A Key finding has an interpretation once its text is written. */
const hasInterpretation = (s: StudyState, id: string) =>
  Boolean(s.interpretations[id]?.trim());

/** First stage that is not complete: everything up to it is open. */
export const frontier = (s: StudyState) => {
  const i = s.done.indexOf(false);
  return i < 0 ? STAGE_COUNT - 1 : i;
};

export const setDone = (s: StudyState, stage: number, value: boolean) => ({
  ...s,
  done: s.done.map((d, i) => (i === stage ? value : d)),
});

export const toggleIn = (list: string[], id: string, on: boolean) =>
  on ? [...new Set([...list, id])] : list.filter((x) => x !== id);

export function resultStatus(state: StudyState, id: string) {
  if (state.excluded.includes(id)) {
    return "Excluded";
  }
  return isReviewed(state, id) ? "Reviewed" : "Not reviewed";
}
