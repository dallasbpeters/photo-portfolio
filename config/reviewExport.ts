import { richTextPlainText } from "./proposal.js";
import { numberPins, PIN_LABELS, type ReviewDoc } from "./review.js";
import { NOTE_STATUS_LABELS, type ReviewDecisions } from "./reviewDecision.js";
import type { ReviewFeedback } from "./reviewFeedback.js";
import { PRIORITY_BY_KIND, REVIEW_FIX_PRIORITIES } from "./reviewPriorities.js";

/**
 * A review's numbered notes as rows for a spreadsheet: one row per note,
 * numbered as the page numbers them, with what the client decided and said
 * on each. The writer (src/components/review/reviewWorkbook.ts) only lays
 * these out, so what the file says is tested here, without a workbook.
 */
export interface ReviewExportRow {
  comments: string;
  decidedBy: string;
  kind: string;
  link: string;
  n: number;
  note: string;
  priority: string;
  screen: string;
  status: string;
  title: string;
  wcag: string;
}

export const REVIEW_EXPORT_COLUMNS: {
  header: string;
  key: keyof ReviewExportRow;
  width: number;
}[] = [
  { header: "#", key: "n", width: 6 },
  { header: "Screen", key: "screen", width: 24 },
  { header: "Type", key: "kind", width: 15 },
  { header: "Priority", key: "priority", width: 15 },
  { header: "Title", key: "title", width: 36 },
  { header: "Note", key: "note", width: 70 },
  { header: "WCAG", key: "wcag", width: 12 },
  { header: "Status", key: "status", width: 13 },
  { header: "Decided by", key: "decidedBy", width: 16 },
  { header: "Comments", key: "comments", width: 50 },
  { header: "Link", key: "link", width: 14 },
];

const priorityLabel = (key: string | undefined): string =>
  REVIEW_FIX_PRIORITIES.find((p) => p.key === key)?.label ?? "";

/** The note's comments, oldest first, each as "Name: what they said". */
const commentsOn = (feedback: ReviewFeedback[], pinId: string): string =>
  feedback
    .filter((f) => f.pinId === pinId && f.body)
    .map((f) => `${f.author}: ${f.body}`)
    .join("\n");

export const reviewExportRows = ({
  decisions,
  doc,
  feedback,
  pageUrl,
}: {
  decisions: ReviewDecisions;
  doc: ReviewDoc;
  feedback: ReviewFeedback[];
  /** The published review's address, for each note's link. */
  pageUrl: string;
}): ReviewExportRow[] =>
  numberPins(doc).map(({ n, pin, screen }) => {
    const decision = decisions[pin.id];
    return {
      comments: commentsOn(feedback, pin.id),
      decidedBy: decision?.by ?? "",
      kind: PIN_LABELS[pin.kind],
      link: `${pageUrl}#note-${pin.id}`,
      n,
      note: richTextPlainText(pin.body).trim(),
      priority: priorityLabel(PRIORITY_BY_KIND[pin.kind]),
      screen: screen.title || "Screen",
      status: decision ? NOTE_STATUS_LABELS[decision.status] : "",
      title: pin.title || "Note",
      wcag: pin.wcag?.criteria.join(", ") ?? "",
    };
  });

const UNSAFE_NAME = /[^\w-]+/g;

/** A file name from the review's title: "acme-review-notes.xlsx". */
export const reviewExportName = (title: string): string => {
  const base = title.trim().toLowerCase().replace(UNSAFE_NAME, "-");
  return `${base.replace(/^-+|-+$/g, "") || "review"}-notes.xlsx`;
};
