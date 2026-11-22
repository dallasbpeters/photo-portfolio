import { Tag, type TagVariant } from "../kit/Tag";
import { type FindingStatus, resultStatus, type StudyState } from "./useStudy";

const resultTags = {
  Excluded: "excluded",
  "Not reviewed": "not-reviewed",
  Reviewed: "reviewed",
} as const;
const findingTags: Record<FindingStatus, TagVariant> = {
  approved: "reviewed",
  pending: "not-reviewed",
  rejected: "excluded",
};
const findingLabels = {
  approved: "Approved",
  pending: "Pending review",
  rejected: "Rejected",
};

export function ResultTag({ state, id }: { state: StudyState; id: string }) {
  return <Tag variant={resultTags[resultStatus(state, id)]} />;
}

export function FindingTag({ status }: { status: FindingStatus }) {
  return <Tag variant={findingTags[status]}>{findingLabels[status]}</Tag>;
}
