import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import type { BoardItem } from "../../types";
import { type TemplateRole as Role, roleOf } from "../studio/layouts/templates";

/**
 * What a layer stands for when its frame is saved to the Studio as a
 * template: which of the Studio's words go in it, or the photo. "Fixed"
 * keeps it as designed.
 */

const NONE = "fixed";

const WORDS: { label: string; value: Role | typeof NONE }[] = [
  { label: "Fixed", value: NONE },
  { label: "Small line", value: "kicker" },
  { label: "Headline", value: "headline" },
  { label: "Body", value: "body" },
  { label: "Button", value: "cta" },
  { label: "Handle", value: "handle" },
];

const PICTURES: { label: string; value: Role | typeof NONE }[] = [
  { label: "Fixed", value: NONE },
  { label: "Photo", value: "photo" },
];

export function TemplateRole({
  item,
  onPatch,
}: {
  item: BoardItem;
  onPatch: (patch: Partial<BoardItem>) => void;
}) {
  const isText = item.kind === "text" || item.kind === "note";
  const isPicture = item.kind === "photo" || item.kind === "reference";
  if (!(isText || isPicture)) {
    return null;
  }
  const options = isText ? WORDS : PICTURES;
  return (
    <Select
      items={options}
      onValueChange={(next) => {
        const { templateRole: _was, ...rest } = item.config ?? {};
        onPatch({
          config:
            next && next !== NONE ? { ...rest, templateRole: next } : rest,
        });
      }}
      value={roleOf(item.config) ?? NONE}
    >
      <SelectTrigger
        aria-label="Template role: what the Studio fills this with"
        size="sm"
        title="Template role: what the Studio fills this with"
        tone="board"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
