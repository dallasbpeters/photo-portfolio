import { Badge } from "../kit/Badge";
import type { FindingOrigin } from "./useStudy";

/**
 * Who wrote it, in one icon and one phrase, the same on every screen
 * (Vin #126). The robot face (the kit's AI badge) marks an AI draft no
 * person has edited; a pencil marks an AI draft a person has edited; a person marks
 * text a person wrote. Whether it is approved is a separate badge.
 */
export const PROVENANCE: Record<
  FindingOrigin,
  {
    label: string;
    title: string;
    variant: "ai" | "ai-edited" | "human";
  }
> = {
  ai: {
    label: "AI draft",
    title:
      "Drafted by AI from your study results. No one has edited it. Check it against the source before you rely on it.",
    variant: "ai",
  },
  edited: {
    label: "AI draft, edited",
    title: "Drafted by AI, then edited by a person on this project.",
    variant: "ai-edited",
  },
  person: {
    label: "Written by you",
    title: "Written by a person on this project. AI did not draft it.",
    variant: "human",
  },
};

export function Provenance({ origin }: { origin: FindingOrigin }) {
  const { label, title, variant } = PROVENANCE[origin];
  return (
    <Badge title={title} variant={variant}>
      {label}
    </Badge>
  );
}
