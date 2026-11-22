import { type Paper, type PaperStatus, papers } from "./studyData";
import type { StudyState } from "./useStudy";

export interface SearchEntry {
  date: string;
  query: string;
  records: number;
  topic: string;
}

export const paperCatalog = (state: StudyState) => [
  ...papers,
  ...state.knownPapers,
];

export function topicStatuses(state: StudyState, id: string) {
  if (id === state.originalEvidenceTopic) {
    return state.paperStatus;
  }
  return state.topicEvidence[id] ?? {};
}

export function setTopicStatuses(
  state: StudyState,
  id: string,
  statuses: Record<string, PaperStatus>
): StudyState {
  if (id === state.originalEvidenceTopic) {
    return { ...state, paperStatus: statuses };
  }
  return {
    ...state,
    topicEvidence: { ...state.topicEvidence, [id]: statuses },
  };
}

const formulaPrefix = /^[=+@\-\t\r\n]/;

export function exportSearchLog(entries: SearchEntry[]) {
  const quote = (value: string) => {
    const safe = formulaPrefix.test(value) ? `'${value}` : value;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  const rows = entries.map((entry) => [
    "Project literature",
    entry.date,
    entry.topic,
    entry.query,
    String(entry.records),
  ]);
  const csv = [["Database", "Date", "Topic", "Query", "Records"], ...rows]
    .map((row) => row.map(quote).join(","))
    .join("\r\n");
  const url = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8" })
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "evidence-search-log.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function knownPaper(title: string, article: string): Paper {
  return {
    abstract: article,
    aiSuggested: false,
    authors: "",
    id: crypto.randomUUID(),
    journal: "",
    manual: true,
    score: 0,
    status: "shortlisted",
    title,
    year: null,
  };
}
