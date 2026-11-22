import { useCallback, useEffect, useState } from "react";
import { projects } from "../navigation";
import {
  aiDrafts,
  DRAFTED_WORDS,
  fileSections,
  keyFindings,
  manuscriptSections,
  type PaperStatus,
  papers,
  resultRows,
  type SectionId,
  type StudyFile,
  seedFiles,
  wordCount,
} from "./studyData";

export interface EvidenceLink {
  findingId: string;
  id: string;
  paperId: string;
  passageId: string;
}

export interface StudyState {
  /** Per stage: has the reviewer marked it complete? */
  done: boolean[];
  excluded: string[];
  files: StudyFile[];
  interpretations: Record<string, string>;
  links: EvidenceLink[];
  /** Additional instructions entered at ingestion. */
  notes: string;
  paperStatus: Record<string, PaperStatus>;
  /** Shortlisted papers whose full text has been read. */
  readPapers: string[];
  resolved: string[];
  reviewed: string[];
  sections: Record<SectionId, string>;
  submitted: boolean;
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

/** Seeds a project at the step its dashboard row says it is on. */
export function seedStudy(project: string): StudyState {
  const row = projects.find((p) => p.id === project);
  const finished = row?.progress === 100;
  const step = finished ? STAGE_COUNT + 1 : (row?.step ?? 1);
  const past = (stage: number) => stage < step - 1;
  const state: StudyState = {
    done: Array.from({ length: STAGE_COUNT }, (_, i) => past(i)),
    excluded: [],
    files: seedFiles(project),
    interpretations: {},
    links: [],
    notes: "",
    paperStatus: initialPaperStatus(),
    readPapers: [],
    resolved: [],
    reviewed: [],
    sections: emptySections(),
    submitted: finished,
  };
  if (past(1)) {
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
        findingId: keyFindings[0].id,
        id: "seed-link-1",
        paperId: "p-fritsch",
        passageId: "p-fritsch-results",
      },
      {
        findingId: keyFindings[1].id,
        id: "seed-link-2",
        paperId: "p-bosch",
        passageId: "p-bosch-discussion",
      },
    ];
    state.interpretations = {
      [keyFindings[0].id]:
        "Our selectivity for PIK3CA-mutant lines agrees with Fritsch et al.",
    };
  }
  if (finished) {
    state.sections = { ...aiDrafts };
  }
  return state;
}

function load(project: string): StudyState {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + project);
    if (raw) {
      const saved = JSON.parse(raw) as StudyState;
      // An upload cannot survive a reload; settle any that were in flight.
      saved.files = saved.files.map((f) =>
        f.status === "uploading"
          ? { ...f, detail: "Upload interrupted", progress: 0, status: "error" }
          : f
      );
      return { ...seedStudy(project), ...saved };
    }
  } catch {
    // Storage unavailable or corrupt: start from the seed.
  }
  return seedStudy(project);
}

/** Study state for one project, kept in memory and mirrored to localStorage. */
export function useStudy(project: string) {
  const [state, setState] = useState(() => load(project));
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PREFIX + project, JSON.stringify(state));
    } catch {
      // Private mode or quota: the demo still works in memory.
    }
  }, [project, state]);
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
    (r) => r.issue && !s.resolved.includes(r.id) && !s.excluded.includes(r.id)
  );

export const shortlisted = (s: StudyState) =>
  papers.filter((p) => s.paperStatus[p.id] === "shortlisted");

const TRIAGED: PaperStatus[] = ["reviewed", "shortlisted", "excluded"];

export const draftedSections = (s: StudyState) =>
  manuscriptSections.filter(
    (m) => wordCount(s.sections[m.id]) >= DRAFTED_WORDS
  );

/** 0-100 for each stage. */
export function stageProgress(s: StudyState, stage: number): number {
  if (s.done[stage]) {
    return 100;
  }
  const pct = (part: number, whole: number) =>
    whole ? Math.round((part / whole) * 100) : 0;
  switch (stage) {
    case 0: {
      const provided = fileSections.filter((section) =>
        s.files.some((f) => f.category === section.id && f.status === "parsed")
      ).length;
      return pct(provided, fileSections.length);
    }
    case 1: {
      const active = resultRows.filter((r) => !s.excluded.includes(r.id));
      const reviewed = active.filter((r) => s.reviewed.includes(r.id)).length;
      return pct(reviewed, active.length);
    }
    case 2: {
      const triaged = papers.filter((p) =>
        TRIAGED.includes(s.paperStatus[p.id])
      ).length;
      return pct(triaged, papers.length);
    }
    case 3: {
      const list = shortlisted(s);
      return pct(
        list.filter((p) => s.readPapers.includes(p.id)).length,
        list.length
      );
    }
    default:
      return pct(draftedSections(s).length, manuscriptSections.length);
  }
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
        : "Mark every included result reviewed first.";
    case 2:
      return shortlisted(s).length
        ? null
        : "Shortlist at least one paper first.";
    case 3:
      if (!s.links.length) {
        return "Link at least one passage to a finding first.";
      }
      return null;
    default:
      return draftedSections(s).length === manuscriptSections.length
        ? null
        : `Draft every section (${DRAFTED_WORDS}+ words each) first.`;
  }
}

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
