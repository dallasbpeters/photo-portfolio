import type { Source } from "./Provenance";
import { type Paper, readerSections } from "./studyData";
import type { StudyState } from "./useStudy";

export interface PaperPassage {
  findingIds?: string[];
  heading: string;
  id: string;
  /** The article section the passage was taken from, when it was. */
  sectionId?: string;
  /** Suggested by Pretext's scan, not chosen by the reviewer. */
  suggested?: boolean;
  text: string;
  topicIds?: string[];
}

export interface PaperSource {
  authors?: string;
  journal?: string;
  /** How the text arrived: a PubMed record, an uploaded PDF or pasted text. */
  origin?: "pubmed" | "pdf" | "text";
  /** The PubMed ID, when the paper came from a PubMed record. */
  pmid?: string;
  published?: string;
  text?: string;
  url?: string;
}

export function hasArticleText(paper: Paper, state: StudyState) {
  const source = state.paperSources[paper.id];
  if (source?.text || source?.url) {
    return Boolean(source.text?.trim());
  }
  return paper.manual
    ? Boolean(paper.abstract.trim())
    : paper.status !== "needs-full-text";
}

export function articleSections(
  paper: Paper,
  state: StudyState
): PaperPassage[] {
  const text =
    state.paperSources[paper.id]?.text ?? (paper.manual ? paper.abstract : "");
  if (text.trim()) {
    return [{ heading: "Article text", id: `${paper.id}-article`, text }];
  }
  if (!hasArticleText(paper, state)) {
    return [];
  }
  return readerSections(paper);
}

const words = /[\p{L}\p{N}]+/gu;
const paragraphs = /\n\s*\n|(?<=[.!?])\s+(?=[\p{Lu}\d])/u;
const common = new Set([
  "about",
  "across",
  "after",
  "among",
  "based",
  "between",
  "finding",
  "from",
  "have",
  "into",
  "more",
  "paper",
  "patients",
  "results",
  "showed",
  "study",
  "than",
  "that",
  "their",
  "these",
  "this",
  "those",
  "using",
  "were",
  "which",
  "with",
]);

function keywords(value: string) {
  return new Set(
    (value.toLowerCase().match(words) ?? []).filter(
      (word) => word.length >= 4 && !common.has(word)
    )
  );
}

export function scanPassages(
  sections: PaperPassage[],
  findings: { id: string; label: string }[],
  topics: { id: string; title: string }[]
): PaperPassage[] {
  const targets = [
    ...findings.map((f) => ({
      finding: true,
      id: f.id,
      words: keywords(f.label),
    })),
    ...topics.map((t) => ({
      finding: false,
      id: t.id,
      words: keywords(t.title),
    })),
  ];
  const matches: PaperPassage[] = [];
  for (const section of sections) {
    for (const [index, text] of section.text.split(paragraphs).entries()) {
      const terms = keywords(text);
      const hits = targets.filter(
        (target) =>
          target.words.size > 0 &&
          [...target.words].filter((word) => terms.has(word)).length >=
            Math.min(2, target.words.size)
      );
      if (hits.length) {
        matches.push({
          findingIds: hits.filter((h) => h.finding).map((h) => h.id),
          heading: section.heading,
          id: `${section.id}-match-${index}`,
          sectionId: section.id,
          suggested: true,
          text: text.trim(),
          topicIds: hits.filter((h) => !h.finding).map((h) => h.id),
        });
      }
    }
  }
  return matches;
}

/**
 * Where a paper came from, in a few words, for the chip beside its title
 * (Vin #158, #181): source text and AI output must never be confused.
 */
export function paperOrigin(
  paper: { manual?: boolean },
  source?: PaperSource
): Source {
  if (source?.pmid) {
    return { kind: "pubmed", label: `From PubMed · PMID ${source.pmid}` };
  }
  if (source?.origin === "pdf") {
    return { kind: "upload", label: "Uploaded PDF · not verified" };
  }
  if (source?.origin === "text") {
    return { kind: "pasted", label: "Pasted text · not verified" };
  }
  if (source?.url) {
    return { kind: "pubmed", label: "From Europe PMC" };
  }
  if (paper.manual) {
    return { kind: "added", label: "Added by you · not verified" };
  }
  return { kind: "search", label: "From PubMed search" };
}
